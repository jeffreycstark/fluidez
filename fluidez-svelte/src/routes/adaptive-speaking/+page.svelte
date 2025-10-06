<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { useMachine } from '@xstate/svelte';
	import { goto } from '$app/navigation';
	import { adaptiveSpeakingMachine } from '../../machines/adaptiveSpeakingMachine';
	import { saveAttempt, logEvent } from '../../lib/supabase';
	import { realtimeManager, type NLPMetrics } from '../../lib/realtimeSubscriptionMinimal';
	import EnhancedRecorder from '../../components/EnhancedRecorder.svelte';
	import SynonymNudge from '../../components/SynonymNudge.svelte';

	// XState machine integration with Svelte
	const { snapshot, send } = useMachine(adaptiveSpeakingMachine);

	let attemptId = $state<string | null>(null);
	let realtimeConnected = $state(false);
	let unsubscribe: (() => void) | null = null;

	// Reactive state derivations
	const currentState = $derived($snapshot.value);
	const context = $derived($snapshot.context);

	// Initialize session when in intro state
	$effect(() => {
		if ($snapshot.matches('intro') && !attemptId) {
			initializeSession();
		}
	});

	// Setup realtime subscription
	$effect(() => {
		if (!attemptId) return;

		unsubscribe = realtimeManager.subscribeToNLPMetrics(
			attemptId,
			(metrics: NLPMetrics) => {
				console.log('NLP Metrics received:', metrics);
				send({ type: 'NLP_METRICS_RECEIVED', metrics });

				// Check for specific triggers
				if (metrics.word_frequency?.['good'] >= 3) {
					send({
						type: 'TRIGGER_GOOD_SYNONYMS',
						payload: {
							reason: 'You used "good" multiple times',
							targetWord: 'good'
						}
					});
				}
			}
		);

		realtimeConnected = true;

		return () => {
			if (unsubscribe) {
				unsubscribe();
				realtimeConnected = false;
			}
		};
	});

	async function initializeSession() {
		try {
			const attempt = {
				learner_id: 'user-' + Date.now(),
				started_at: new Date().toISOString(),
				meta: { flow: 'adaptive_speaking' }
			};

			const savedAttempt = await saveAttempt(attempt);
			if (savedAttempt.id) {
				attemptId = savedAttempt.id;
				send({ type: 'START', attemptId: savedAttempt.id });

				await logEvent({
					attempt_id: savedAttempt.id,
					t: 0,
					type: 'adaptive_flow_started',
					payload: { flow: 'adaptive_speaking' }
				});
			}
		} catch (error) {
			console.error('Failed to initialize session:', error);
		}
	}

	function handleRecordingComplete(pauseRatio: number, storageKey: string, _jobId: string | null) {
		// Simulate transcript for testing
		const testTranscript = "This is good. Very good. The weather is good today. Good good good.";

		send({
			type: 'RECORDING_COMPLETE',
			pauseRatio,
			storageKey,
			transcript: testTranscript
		});

		// Simulate NLP metrics for testing
		if ($snapshot.matches('initialRecording')) {
			setTimeout(() => {
				const mockMetrics: NLPMetrics = {
					ttr: 0.3,
					repeated_words: ['good'],
					word_frequency: {
						'good': 5,
						'is': 2,
						'the': 1,
						'weather': 1,
						'today': 1,
						'very': 1,
						'this': 1
					},
					vocabulary_diversity: 0.3,
					pause_ratio: pauseRatio,
					wpm: 120
				};

				send({ type: 'NLP_METRICS_RECEIVED', metrics: mockMetrics });
			}, 1000);
		}
	}

	onDestroy(() => {
		if (unsubscribe) unsubscribe();
	});
</script>

<div class="container">
	<div class="header">
		<h1>Adaptive Speaking Flow</h1>
		<div class="state-indicator">
			State: <strong>{String(currentState)}</strong>
			{#if context.nlpMetrics}
				<span> | TTR: {(context.nlpMetrics.ttr * 100).toFixed(1)}%</span>
			{/if}
		</div>
	</div>

	<div class="content">
		{#if currentState === 'idle'}
			<div style="text-align: center;">
				<h2>Adaptive Speaking Practice</h2>
				<p>This intelligent system adapts to your speaking patterns!</p>
				<button onclick={() => initializeSession()} class="btn">
					Start Adaptive Flow
				</button>
			</div>

		{:else if currentState === 'intro'}
			<div style="text-align: center;">
				<h2>Welcome to Adaptive Speaking</h2>
				<p>I'll analyze your speech and provide personalized exercises.</p>
				<p>First, let's hear you speak for 20 seconds about any topic.</p>
				<button onclick={() => send({ type: 'BEGIN_RECORDING' })} class="btn">
					Begin Assessment
				</button>
			</div>

		{:else if currentState === 'initialRecording'}
			<div>
				<h2>Initial Assessment</h2>
				<p>Speak naturally about any topic. Try saying "good" multiple times to test the adaptive system!</p>
				{#if attemptId}
					<EnhancedRecorder
						{attemptId}
						itemId="initial_assessment"
						duration={20}
						onComplete={handleRecordingComplete}
					/>
				{/if}
				<div class="test-hint">
					<strong>Test Hint:</strong> Say "good good good" or use "good" 3+ times to trigger the synonym nudge!
				</div>
			</div>

		{:else if currentState === 'processingMetrics'}
			<div style="text-align: center;">
				<h2>Analyzing Your Speech...</h2>
				<div class="spinner">⏳</div>
				<p>Processing speech patterns and vocabulary...</p>
				<p style="font-size: 0.9rem; color: #666;">
					Realtime: {realtimeConnected ? '🟢 Connected' : '🔴 Disconnected'}
				</p>
			</div>

		{:else if currentState === 'synonymNudge'}
			{#if attemptId}
				<SynonymNudge
					targetWord="good"
					suggestions={['excellent', 'great', 'wonderful', 'fantastic', 'superb', 'outstanding']}
					message={`You used "good" ${context.nlpMetrics?.word_frequency?.['good'] || 3} times. Let's expand your vocabulary!`}
					{attemptId}
					onComplete={() => send({ type: 'COMPLETE_ADAPTIVE_ITEM' })}
					onSkip={() => send({ type: 'SKIP_ADAPTIVE_ITEM' })}
				/>
			{/if}

		{:else if currentState === 'adaptiveItem'}
			{@const currentItem = context.adaptiveItems[context.currentItemIndex]}
			{#if currentItem}
				<div class="adaptive-item">
					<h2>{currentItem.content.title || 'Adaptive Exercise'}</h2>
					<p>{currentItem.reason}</p>
					<div style="margin-top: 1rem;">
						{currentItem.content.message}
					</div>
					<button onclick={() => send({ type: 'COMPLETE_ADAPTIVE_ITEM' })} class="btn">
						Continue
					</button>
				</div>
			{:else}
				<div>Loading adaptive content...</div>
			{/if}

		{:else if currentState === 'mainPractice'}
			<div>
				<h2>Main Practice</h2>
				<p>Great! Now try speaking again using more varied vocabulary.</p>
				{#if attemptId}
					<EnhancedRecorder
						{attemptId}
						itemId="main_practice"
						duration={30}
						onComplete={handleRecordingComplete}
					/>
				{/if}
			</div>

		{:else if currentState === 'summary'}
			<div class="summary">
				<h2>🎯 Adaptive Practice Complete!</h2>

				<div class="metrics">
					<h3>Your Progress</h3>
					{#if context.nlpMetrics}
						<p>Vocabulary Diversity (TTR): {(context.nlpMetrics.ttr * 100).toFixed(1)}%</p>
						<p>Words Per Minute: {context.nlpMetrics.wpm}</p>
						<p>Pause Ratio: {((context.nlpMetrics.pause_ratio || 0) * 100).toFixed(1)}%</p>
					{/if}

					<h3>Adaptive Interventions</h3>
					{#if context.triggeredRules.length > 0}
						<ul>
							{#each context.triggeredRules as rule}
								<li>{rule.replace(/_/g, ' ')}</li>
							{/each}
						</ul>
					{:else}
						<p>No interventions needed - great job!</p>
					{/if}

					<h3>Recordings</h3>
					<ul>
						{#each context.recordings as rec, idx}
							<li>
								{rec.stage}: Pause ratio {((rec.pauseRatio || 0) * 100).toFixed(1)}%
							</li>
						{/each}
					</ul>
				</div>

				<button
					onclick={() => {
						send({ type: 'FINISH' });
						if (attemptId) {
							goto(`/results/${attemptId}`);
						}
					}}
					class="btn"
				>
					View Detailed Results
				</button>
			</div>

		{:else if currentState === 'done'}
			<div style="text-align: center;">
				<h2>Thank You!</h2>
				<p>Your adaptive practice session is complete.</p>
				<button onclick={() => window.location.reload()} class="btn">
					Start New Session
				</button>
			</div>

		{:else}
			<div>Loading...</div>
		{/if}
	</div>

	<!-- Debug panel -->
	<div class="debug">
		<strong>Debug Info:</strong>
		<pre>{JSON.stringify({
			state: currentState,
			attemptId,
			realtime: realtimeConnected,
			metrics: context.nlpMetrics ? {
				ttr: context.nlpMetrics.ttr,
				good_count: context.nlpMetrics.word_frequency?.['good']
			} : null
		}, null, 2)}</pre>
	</div>
</div>

<style>
	.container {
		max-width: 900px;
		margin: 0 auto;
		padding: 2rem;
	}

	.header {
		margin-bottom: 2rem;
		text-align: center;
	}

	.state-indicator {
		padding: 0.5rem 1rem;
		background-color: #f0f0f0;
		border-radius: 6px;
		font-size: 0.9rem;
		margin-top: 1rem;
	}

	.content {
		min-height: 400px;
		padding: 2rem;
		background-color: white;
		border-radius: 12px;
		box-shadow: 0 2px 8px rgba(0,0,0,0.1);
	}

	.btn {
		padding: 0.75rem 2rem;
		font-size: 1.1rem;
		background-color: #4CAF50;
		color: white;
		border: none;
		border-radius: 6px;
		cursor: pointer;
		margin-top: 1rem;
	}

	.btn:hover {
		background-color: #45a049;
	}

	.spinner {
		font-size: 3rem;
		animation: spin 2s linear infinite;
	}

	@keyframes spin {
		0% { transform: rotate(0deg); }
		100% { transform: rotate(360deg); }
	}

	.test-hint {
		margin-top: 1rem;
		padding: 1rem;
		background-color: #E3F2FD;
		border-radius: 8px;
		border: 1px solid #2196F3;
	}

	.adaptive-item {
		padding: 2rem;
		background-color: #F3E5F5;
		border-radius: 12px;
		text-align: center;
	}

	.summary {
		text-align: center;
	}

	.metrics {
		margin: 2rem 0;
		padding: 1.5rem;
		background-color: #f8f9fa;
		border-radius: 8px;
		text-align: left;
	}

	.debug {
		margin-top: 2rem;
		padding: 1rem;
		background-color: #f0f0f0;
		border-radius: 8px;
		font-size: 0.8rem;
		font-family: monospace;
	}
</style>