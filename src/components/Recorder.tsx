import { useState, useRef, useEffect } from 'react';
import { supabase, logEvent, logArtifact } from '../lib/supabase';

interface RecorderProps {
  attemptId: string;
  itemId?: string;
  onComplete?: (pauseRatio: number, storageKey: string) => void;
}

export function Recorder({ attemptId, itemId, onComplete }: RecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [pauseRatio, setPauseRatio] = useState<number | null>(null);
  const [wpmEstimate, setWpmEstimate] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(20);
  const [isProcessing, setIsProcessing] = useState(false);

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
      setTimeLeft(20);

      // Get user media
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

      // Start recording
      mediaRecorderRef.current.start();
      setIsRecording(true);
      startTimeRef.current = Date.now();

      // Log start event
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

      // Auto-stop after 20 seconds
      setTimeout(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
          stopRecording();
        }
      }, 20000);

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

    try {
      // Create audio blob
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });

      // Calculate pause ratio
      const ratio = await calculatePauseRatio(audioBlob);
      setPauseRatio(ratio);

      // Estimate WPM (placeholder - based on pause ratio)
      const estimatedWpm = Math.round(120 * (1 - ratio)); // Crude estimate
      setWpmEstimate(estimatedWpm);

      // Generate storage key
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const storageKey = `recordings/${attemptId}/${timestamp}.webm`;

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('artifacts')
        .upload(storageKey, audioBlob, {
          contentType: 'audio/webm',
          upsert: false
        });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        throw uploadError;
      }

      // Log artifact
      await logArtifact({
        attempt_id: attemptId,
        item_id: itemId,
        kind: 'audio',
        storage_key: storageKey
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
          duration_ms: Date.now() - startTimeRef.current
        }
      });

      console.log('Recording processed:', { pauseRatio: ratio, storageKey });

      if (onComplete) {
        onComplete(ratio, storageKey);
      }

    } catch (error) {
      console.error('Error processing recording:', error);
      alert('Failed to process recording. Check console for details.');
    } finally {
      setIsProcessing(false);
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

          // Get raw audio data
          const channelData = audioBuffer.getChannelData(0);
          const sampleRate = audioBuffer.sampleRate;

          // Calculate frame size (10ms frames)
          const frameSize = Math.floor(sampleRate * 0.01);
          const frameCount = Math.floor(channelData.length / frameSize);

          // Energy threshold for silence detection (adjust as needed)
          const silenceThreshold = 0.01;
          let silentFrames = 0;

          // Analyze each frame
          for (let i = 0; i < frameCount; i++) {
            const start = i * frameSize;
            const end = start + frameSize;

            // Calculate RMS energy for this frame
            let sum = 0;
            for (let j = start; j < end; j++) {
              sum += channelData[j] * channelData[j];
            }
            const rms = Math.sqrt(sum / frameSize);

            // Count as silent if below threshold
            if (rms < silenceThreshold) {
              silentFrames++;
            }
          }

          // Calculate pause ratio
          const ratio = silentFrames / frameCount;
          audioContext.close();
          resolve(ratio);

        } catch (error) {
          console.error('Error analyzing audio:', error);
          resolve(0.5); // Default to 50% if analysis fails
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
      <h3>Audio Recorder</h3>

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
          Processing audio...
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
        {isRecording ? 'Stop Recording' : 'Start Recording (20s)'}
      </button>

      <div style={{
        marginTop: '1rem',
        fontSize: '0.9rem',
        color: '#666'
      }}>
        {!isRecording && !isProcessing && pauseRatio === null &&
          'Click to start a 20-second recording'}
        {!isRecording && !isProcessing && pauseRatio !== null &&
          'Recording complete! Audio uploaded to storage.'}
      </div>
    </div>
  );
}