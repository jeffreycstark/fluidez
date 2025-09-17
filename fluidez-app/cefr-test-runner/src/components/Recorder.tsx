import { useState, useRef, useCallback } from 'react';
import { supabase, saveEvent, saveArtifact } from '../lib/supabase';

interface RecorderProps {
  attemptId: string | null;
  onRecordingComplete?: (pauseRatio: number, wpm: number) => void;
}

export function Recorder({ attemptId, onRecordingComplete }: RecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [pauseRatio, setPauseRatio] = useState<number | null>(null);
  const [wpm, setWpm] = useState<number | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const silenceFramesRef = useRef<number>(0);
  const totalFramesRef = useRef<number>(0);
  const recordingStartTime = useRef<number>(0);

  const startRecording = useCallback(async () => {
    if (!attemptId) {
      setUploadStatus('❌ Create an attempt first!');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      // Setup audio context for analysis
      audioContextRef.current = new AudioContext();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 2048;
      source.connect(analyserRef.current);

      // Setup media recorder
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';

      mediaRecorderRef.current = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 128000
      });

      chunksRef.current = [];
      silenceFramesRef.current = 0;
      totalFramesRef.current = 0;
      recordingStartTime.current = Date.now();

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        await processRecording(blob);

        // Cleanup
        stream.getTracks().forEach(track => track.stop());
        if (audioContextRef.current) {
          audioContextRef.current.close();
        }
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setUploadStatus('🎤 Recording...');

      // Analyze audio for pauses
      const analyzeAudio = () => {
        if (!analyserRef.current || !isRecording) return;

        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Float32Array(bufferLength);
        analyserRef.current.getFloatTimeDomainData(dataArray);

        // Calculate RMS (root mean square) for volume level
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i] * dataArray[i];
        }
        const rms = Math.sqrt(sum / bufferLength);

        // Consider silence if RMS is below threshold
        const silenceThreshold = 0.01;
        if (rms < silenceThreshold) {
          silenceFramesRef.current++;
        }
        totalFramesRef.current++;

        requestAnimationFrame(analyzeAudio);
      };
      analyzeAudio();

      // Auto-stop after 20 seconds
      setTimeout(() => {
        stopRecording();
      }, 20000);

    } catch (error) {
      console.error('Error starting recording:', error);
      setUploadStatus(`❌ Error: ${error}`);
    }
  }, [attemptId]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }, []);

  const processRecording = async (blob: Blob) => {
    try {
      setUploadStatus('📊 Processing audio...');

      // Calculate pause ratio
      const calculatedPauseRatio = totalFramesRef.current > 0
        ? silenceFramesRef.current / totalFramesRef.current
        : 0;
      setPauseRatio(calculatedPauseRatio);

      // Estimate WPM (placeholder - would need speech recognition for accurate count)
      const recordingDuration = (Date.now() - recordingStartTime.current) / 1000;
      const estimatedWords = Math.max(0, (1 - calculatedPauseRatio)) * recordingDuration * 2.5; // Rough estimate: 150 wpm average
      const estimatedWpm = Math.round((estimatedWords / recordingDuration) * 60);
      setWpm(estimatedWpm);

      // Create a URL for playback
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);

      // Upload to Supabase Storage
      setUploadStatus('☁️ Uploading to storage...');
      const fileName = `${attemptId}/audio_${Date.now()}.webm`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('artifacts')
        .upload(fileName, blob, {
          contentType: blob.type,
          upsert: false
        });

      if (uploadError) throw uploadError;

      // Save artifact record
      await saveArtifact({
        attempt_id: attemptId!,
        item_id: `recording_${Date.now()}`,
        kind: 'audio',
        storage_key: uploadData.path
      });

      // Log pause ratio event
      await saveEvent({
        attempt_id: attemptId!,
        t: Date.now(),
        type: 'pause_ratio',
        payload: {
          value: calculatedPauseRatio,
          duration_seconds: recordingDuration,
          estimated_wpm: estimatedWpm
        }
      });

      setUploadStatus('✅ Recording saved successfully!');

      if (onRecordingComplete) {
        onRecordingComplete(calculatedPauseRatio, estimatedWpm);
      }

    } catch (error) {
      console.error('Error processing recording:', error);
      setUploadStatus(`❌ Error: ${error}`);
    }
  };

  return (
    <div style={{
      padding: '1.5rem',
      background: '#f9fafb',
      borderRadius: '8px',
      marginTop: '1rem'
    }}>
      <h3>🎤 Audio Recorder</h3>

      <div style={{ marginBottom: '1rem' }}>
        {!isRecording ? (
          <button
            onClick={startRecording}
            disabled={!attemptId}
            style={{
              padding: '0.75rem 1.5rem',
              fontSize: '1rem',
              background: attemptId ? '#ef4444' : '#9ca3af',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: attemptId ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <span style={{ fontSize: '1.2rem' }}>🔴</span>
            Start Recording (20s)
          </button>
        ) : (
          <button
            onClick={stopRecording}
            style={{
              padding: '0.75rem 1.5rem',
              fontSize: '1rem',
              background: '#6b7280',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <span style={{ fontSize: '1.2rem' }}>⏹</span>
            Stop Recording
          </button>
        )}
      </div>

      {uploadStatus && (
        <div style={{
          padding: '0.5rem',
          background: '#fff',
          borderRadius: '4px',
          marginBottom: '1rem',
          fontFamily: 'monospace',
          fontSize: '0.9rem'
        }}>
          {uploadStatus}
        </div>
      )}

      {pauseRatio !== null && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '1rem',
          marginTop: '1rem'
        }}>
          <div style={{
            padding: '1rem',
            background: '#dbeafe',
            borderRadius: '4px'
          }}>
            <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>Pause Ratio</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#1e40af' }}>
              {(pauseRatio * 100).toFixed(1)}%
            </div>
          </div>

          <div style={{
            padding: '1rem',
            background: '#dcfce7',
            borderRadius: '4px'
          }}>
            <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>Estimated WPM</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#166534' }}>
              {wpm || 0}
            </div>
          </div>
        </div>
      )}

      {audioUrl && (
        <div style={{ marginTop: '1rem' }}>
          <audio controls src={audioUrl} style={{ width: '100%' }} />
        </div>
      )}

      <div style={{
        marginTop: '1rem',
        padding: '0.5rem',
        background: '#fef3c7',
        borderRadius: '4px',
        fontSize: '0.8rem'
      }}>
        <strong>Note:</strong> Make sure to allow microphone access. Recording will automatically stop after 20 seconds.
      </div>
    </div>
  );
}