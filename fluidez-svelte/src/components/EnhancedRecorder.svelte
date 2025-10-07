<script lang="ts">
	import { onDestroy } from 'svelte';
	import { logEvent } from '../lib/supabase';
	import { signedUpload } from '../lib/signedUpload';

	interface Props {
		attemptId: string;
		itemId?: string;
		duration?: number;
		onComplete?: (pauseRatio: number, storageKey: string, jobId: string | null) => void;
	}

	let { attemptId, itemId, duration = 20, onComplete }: Props = $props();

	let isRecording = $state(false);
	let pauseRatio = $state<number | null>(null);
	let wpmEstimate = $state<number | null>(null);
	let timeLeft = $state(duration);
	let isProcessing = $state(false);
	let uploadProgress = $state('');

	let mediaRecorder: MediaRecorder | null = null;
	let audioChunks: Blob[] = [];
	let audioContext: AudioContext | null = null;
	let analyser: AnalyserNode | null = null;
	let startTime = 0;
	let timerInterval: ReturnType<typeof setInterval> | null = null;

	onDestroy(() => {
		if (timerInterval) clearInterval(timerInterval);
		if (audioContext) audioContext.close();
	});

	async function startRecording() {
		try {
			audioChunks = [];
			pauseRatio = null;
			wpmEstimate = null;
			timeLeft = duration;

			const stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					channelCount: 1,
					sampleRate: 16000,
					echoCancellation: true,
					noiseSuppression: true
				}
			});

			// Setup AudioContext for real-time analysis
			audioContext = new AudioContext();
			const source = audioContext.createMediaStreamSource(stream);
			analyser = audioContext.createAnalyser();
			analyser.fftSize = 256;
			source.connect(analyser);

			// Setup MediaRecorder
			const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
				? 'audio/webm;codecs=opus'
				: 'audio/webm';

			mediaRecorder = new MediaRecorder(stream, { mimeType });

			mediaRecorder.ondataavailable = (event) => {
				if (event.data.size > 0) {
					audioChunks.push(event.data);
				}
			};

			mediaRecorder.onstop = async () => {
				stream.getTracks().forEach(track => track.stop());
				await processRecording();
			};

			mediaRecorder.start();
			isRecording = true;
			startTime = Date.now();

			await logEvent({
				attempt_id: attemptId,
				t: 0,
				type: 'recording_started',
				item_id: itemId,
				payload: { timestamp: new Date().toISOString() }
			});

			// Start countdown timer
			timerInterval = setInterval(() => {
				timeLeft--;
				if (timeLeft <= 0) {
					stopRecording();
				}
			}, 1000);

			// Auto-stop after duration
			setTimeout(() => {
				if (mediaRecorder?.state === 'recording') {
					stopRecording();
				}
			}, duration * 1000);

		} catch (error) {
			console.error('Error starting recording:', error);
			alert('Failed to start recording. Please check microphone permissions.');
		}
	}

	function stopRecording() {
		if (mediaRecorder && mediaRecorder.state === 'recording') {
			if (timerInterval) {
				clearInterval(timerInterval);
				timerInterval = null;
			}
			mediaRecorder.stop();
			isRecording = false;
		}
	}

	async function processRecording() {
		isProcessing = true;
		uploadProgress = 'Processing audio...';

		try {
			const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });

			// Calculate pause ratio
			uploadProgress = 'Analyzing speech patterns...';
			const ratio = await calculatePauseRatio(audioBlob);
			pauseRatio = ratio;

			const estimatedWpm = Math.round(120 * (1 - ratio));
			wpmEstimate = estimatedWpm;

			// Generate storage key
			const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
			const storageKey = `recordings/${attemptId}/${timestamp}.webm`;

			// Use signed upload
			uploadProgress = 'Uploading to cloud...';
			const { jobId } = await signedUpload(audioBlob, storageKey, {
				attemptId,
				itemId,
				kind: 'audio',
				contentType: 'audio/webm'
			});

			// Log pause ratio event
			await logEvent({
				attempt_id: attemptId,
				t: (Date.now() - startTime) / 1000,
				type: 'pause_ratio',
				item_id: itemId,
				payload: {
					pause_ratio: ratio,
					wpm_estimate: estimatedWpm,
					duration_ms: Date.now() - startTime,
					job_id: jobId
				}
			});

			uploadProgress = 'Upload complete!';
			console.log('Recording processed:', { pauseRatio: ratio, storageKey, jobId });

			if (onComplete) {
				onComplete(ratio, storageKey, jobId);
			}

		} catch (error) {
			console.error('Error processing recording:', error);
			uploadProgress = '';
			alert('Failed to process recording. Check console for details.');
		} finally {
			isProcessing = false;
			setTimeout(() => uploadProgress = '', 2000);
		}
	}

	async function calculatePauseRatio(audioBlob: Blob): Promise<number> {
		return new Promise((resolve) => {
			const reader = new FileReader();

			reader.onload = async (e) => {
				try {
					const ctx = new AudioContext();
					const arrayBuffer = e.target?.result as ArrayBuffer;
					const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

					const channelData = audioBuffer.getChannelData(0);
					const sampleRate = audioBuffer.sampleRate;

					const frameSize = Math.floor(sampleRate * 0.01);
					const frameCount = Math.floor(channelData.length / frameSize);

					const silenceThreshold = 0.01;
					let silentFrames = 0;

					for (let i = 0; i < frameCount; i++) {
						const start = i * frameSize;
						const end = start + frameSize;

						let sum = 0;
						for (let j = start; j < end; j++) {
							sum += channelData[j] * channelData[j];
						}
						const rms = Math.sqrt(sum / frameSize);

						if (rms < silenceThreshold) {
							silentFrames++;
						}
					}

					const ratio = silentFrames / frameCount;
					ctx.close();
					resolve(ratio);

				} catch (error) {
					console.error('Error analyzing audio:', error);
					resolve(0.5);
				}
			};

			reader.readAsArrayBuffer(audioBlob);
		});
	}
</script>

<div class="recorder">
	<h3>Audio Recorder (Enhanced)</h3>

	{#if isRecording}
		<div class="recording-indicator">
			<div class="recording-dot">
				⏺ Recording...
			</div>
			<div class="timer">
				Time left: {timeLeft}s
			</div>
		</div>
	{/if}

	{#if isProcessing}
		<div class="processing">
			<div class="spinner">⏳</div>
			{uploadProgress}
		</div>
	{/if}

	{#if pauseRatio !== null}
		<div class="results">
			<div class="pause-ratio">
				Pause Ratio: {(pauseRatio * 100).toFixed(1)}%
			</div>
			{#if wpmEstimate !== null}
				<div class="wpm">
					Estimated WPM: ~{wpmEstimate}
				</div>
			{/if}
		</div>
	{/if}

	<button
		onclick={isRecording ? stopRecording : startRecording}
		disabled={isProcessing}
		class:recording={isRecording}
		class:disabled={isProcessing}
	>
		{isRecording ? 'Stop Recording' : `Start Recording (${duration}s)`}
	</button>

	<div class="hint">
		{#if !isRecording && !isProcessing && pauseRatio === null}
			Click to start a {duration}-second recording
		{:else if !isRecording && !isProcessing && pauseRatio !== null}
			Recording complete! Audio uploaded with signed URL.
		{/if}
	</div>
</div>

<style>
	.recorder {
		padding: 1rem;
		border: 2px solid #ddd;
		border-radius: 8px;
		margin-top: 1rem;
		text-align: center;
	}

	.recording-indicator {
		margin-bottom: 1rem;
	}

	.recording-dot {
		font-size: 2rem;
		color: #ff0000;
		margin-bottom: 0.5rem;
	}

	.timer {
		font-size: 1.5rem;
	}

	.processing {
		margin-bottom: 1rem;
		color: #666;
	}

	.spinner {
		margin-bottom: 0.5rem;
		animation: spin 2s linear infinite;
	}

	@keyframes spin {
		0% { transform: rotate(0deg); }
		100% { transform: rotate(360deg); }
	}

	.results {
		margin-bottom: 1rem;
	}

	.pause-ratio {
		font-size: 1.2rem;
		margin-bottom: 0.5rem;
		color: #333;
	}

	.wpm {
		color: #666;
	}

	button {
		padding: 0.75rem 2rem;
		font-size: 1.1rem;
		cursor: pointer;
		background-color: #4CAF50;
		color: white;
		border: none;
		border-radius: 6px;
	}

	button.recording {
		background-color: #ff4444;
	}

	button.disabled {
		cursor: not-allowed;
		opacity: 0.6;
	}

	button:hover:not(.disabled) {
		opacity: 0.9;
	}

	.hint {
		margin-top: 1rem;
		font-size: 0.9rem;
		color: #666;
	}
</style>
