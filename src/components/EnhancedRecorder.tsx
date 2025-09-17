import { useState, useRef, useEffect } from 'react';
import { logEvent, logArtifact } from '../lib/supabase';
import { signedUpload } from '../lib/signedUpload';

interface EnhancedRecorderProps {
  attemptId: string;
  itemId?: string;
  duration?: number; // in seconds
  onComplete?: (pauseRatio: number, storageKey: string, jobId: string | null) => void;
}

export function EnhancedRecorder({
  attemptId,
  itemId,
  duration = 20,
  onComplete
}: EnhancedRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [pauseRatio, setPauseRatio] = useState<number | null>(null);
  const [wpmEstimate, setWpmEstimate] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(duration);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  const startRecording = async () => {
    try {
      audioChunksRef.current = [];
      setPauseRatio(null);
      setWpmEstimate(null);
      setTimeLeft(duration);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      // Setup AudioContext for real-time analysis
      audioContextRef.current = new AudioContext();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      source.connect(analyserRef.current);

      // Setup MediaRecorder
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';

      mediaRecorderRef.current = new MediaRecorder(stream, { mimeType });

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        await processRecording();
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      startTimeRef.current = Date.now();

      await logEvent({
        attempt_id: attemptId,
        t: 0,
        type: 'recording_started',
        item_id: itemId,
        payload: { timestamp: new Date().toISOString() }
      });

      // Start countdown timer
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            stopRecording();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      // Auto-stop after duration
      setTimeout(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
          stopRecording();
        }
      }, duration * 1000);

    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Failed to start recording. Please check microphone permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processRecording = async () => {
    setIsProcessing(true);
    setUploadProgress('Processing audio...');

    try {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });

      // Calculate pause ratio
      setUploadProgress('Analyzing speech patterns...');
      const ratio = await calculatePauseRatio(audioBlob);
      setPauseRatio(ratio);

      const estimatedWpm = Math.round(120 * (1 - ratio));
      setWpmEstimate(estimatedWpm);

      // Generate storage key
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const storageKey = `recordings/${attemptId}/${timestamp}.webm`;

      // Use signed upload
      setUploadProgress('Uploading to cloud...');
      const { jobId } = await signedUpload(audioBlob, storageKey, {
        attemptId,
        itemId,
        kind: 'audio',
        contentType: 'audio/webm'
      });

      // Log pause ratio event
      await logEvent({
        attempt_id: attemptId,
        t: (Date.now() - startTimeRef.current) / 1000,
        type: 'pause_ratio',
        item_id: itemId,
        payload: {
          pause_ratio: ratio,
          wpm_estimate: estimatedWpm,
          duration_ms: Date.now() - startTimeRef.current,
          job_id: jobId
        }
      });

      setUploadProgress('Upload complete!');
      console.log('Recording processed:', { pauseRatio: ratio, storageKey, jobId });

      if (onComplete) {
        onComplete(ratio, storageKey, jobId);
      }

    } catch (error) {
      console.error('Error processing recording:', error);
      setUploadProgress('');
      alert('Failed to process recording. Check console for details.');
    } finally {
      setIsProcessing(false);
      setTimeout(() => setUploadProgress(''), 2000);
    }
  };

  const calculatePauseRatio = async (audioBlob: Blob): Promise<number> => {
    return new Promise((resolve) => {
      const reader = new FileReader();

      reader.onload = async (e) => {
        try {
          const audioContext = new AudioContext();
          const arrayBuffer = e.target?.result as ArrayBuffer;
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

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
          audioContext.close();
          resolve(ratio);

        } catch (error) {
          console.error('Error analyzing audio:', error);
          resolve(0.5);
        }
      };

      reader.readAsArrayBuffer(audioBlob);
    });
  };

  return (
    <div style={{
      padding: '1rem',
      border: '2px solid #ddd',
      borderRadius: '8px',
      marginTop: '1rem',
      textAlign: 'center'
    }}>
      <h3>Audio Recorder (Enhanced)</h3>

      {isRecording && (
        <div style={{ marginBottom: '1rem' }}>
          <div style={{
            fontSize: '2rem',
            color: '#ff0000',
            marginBottom: '0.5rem'
          }}>
            ⏺ Recording...
          </div>
          <div style={{ fontSize: '1.5rem' }}>
            Time left: {timeLeft}s
          </div>
        </div>
      )}

      {isProcessing && (
        <div style={{ marginBottom: '1rem', color: '#666' }}>
          <div className="spinner" style={{ marginBottom: '0.5rem' }}>⏳</div>
          {uploadProgress}
        </div>
      )}

      {pauseRatio !== null && (
        <div style={{ marginBottom: '1rem' }}>
          <div style={{
            fontSize: '1.2rem',
            marginBottom: '0.5rem',
            color: '#333'
          }}>
            Pause Ratio: {(pauseRatio * 100).toFixed(1)}%
          </div>
          {wpmEstimate !== null && (
            <div style={{ color: '#666' }}>
              Estimated WPM: ~{wpmEstimate}
            </div>
          )}
        </div>
      )}

      <button
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isProcessing}
        style={{
          padding: '0.75rem 2rem',
          fontSize: '1.1rem',
          cursor: isProcessing ? 'not-allowed' : 'pointer',
          backgroundColor: isRecording ? '#ff4444' : '#4CAF50',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          opacity: isProcessing ? 0.6 : 1
        }}
      >
        {isRecording ? 'Stop Recording' : `Start Recording (${duration}s)`}
      </button>

      <div style={{
        marginTop: '1rem',
        fontSize: '0.9rem',
        color: '#666'
      }}>
        {!isRecording && !isProcessing && pauseRatio === null &&
          `Click to start a ${duration}-second recording`}
        {!isRecording && !isProcessing && pauseRatio !== null &&
          'Recording complete! Audio uploaded with signed URL.'}
      </div>
    </div>
  );
}