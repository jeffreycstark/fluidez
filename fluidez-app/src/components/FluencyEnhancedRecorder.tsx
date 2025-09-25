import { useState, useRef, useEffect } from 'react';
import { logEvent } from '../lib/supabase';
import { signedUpload } from '../lib/signedUpload';
import {
  FluencyAnalyzer,
  FluencyMetrics,
  RealTimeFluencyState,
  createFluencyAnalyzer,
  integrateWithEnhancedRecorder,
  FluencyRecorderCallbacks
} from '../lib/fluencyAnalysis';
import { CEFREngine, CEFRLevel } from '../lib/cefrEngine';

interface FluencyEnhancedRecorderProps {
  attemptId: string;
  itemId?: string;
  duration?: number; // in seconds
  targetLevel?: CEFRLevel;
  onComplete?: (pauseRatio: number, storageKey: string, jobId: string | null, fluencyMetrics: FluencyMetrics) => void;
  onRealTimeFluency?: (state: RealTimeFluencyState) => void;
  onInterventionTrigger?: (message: string, type: string) => void;
  enableRealTimeCoaching?: boolean;
}

export function FluencyEnhancedRecorder({
  attemptId,
  itemId,
  duration = 20,
  targetLevel = 'B1',
  onComplete,
  onRealTimeFluency,
  onInterventionTrigger,
  enableRealTimeCoaching = true
}: FluencyEnhancedRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [pauseRatio, setPauseRatio] = useState<number | null>(null);
  const [wpmEstimate, setWpmEstimate] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(duration);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>('');

  // Fluency analysis state
  const [fluencyMetrics, setFluencyMetrics] = useState<FluencyMetrics | null>(null);
  const [realTimeState, setRealTimeState] = useState<RealTimeFluencyState | null>(null);
  const [interventionMessage, setInterventionMessage] = useState<string>('');
  const [showCoachingTip, setShowCoachingTip] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const fluencyAnalyzerRef = useRef<FluencyAnalyzer | null>(null);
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
      if (fluencyAnalyzerRef.current) {
        fluencyAnalyzerRef.current.stopRealTimeAnalysis();
      }
    };
  }, []);

  const startRecording = async () => {
    try {
      audioChunksRef.current = [];
      setPauseRatio(null);
      setWpmEstimate(null);
      setTimeLeft(duration);
      setFluencyMetrics(null);
      setRealTimeState(null);
      setInterventionMessage('');
      setShowCoachingTip(false);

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
      analyserRef.current.smoothingTimeConstant = 0.8;
      source.connect(analyserRef.current);

      // Initialize fluency analyzer
      fluencyAnalyzerRef.current = createFluencyAnalyzer();

      // Setup callbacks for real-time fluency analysis
      const callbacks: FluencyRecorderCallbacks = {
        onRealTimeUpdate: (state) => {
          setRealTimeState(state);
          setWpmEstimate(Math.round(state.current_wpm));
          setPauseRatio(state.running_pause_ratio);
          onRealTimeFluency?.(state);
        },
        onInterventionTrigger: (message, type) => {
          if (enableRealTimeCoaching) {
            setInterventionMessage(message);
            setShowCoachingTip(true);
            onInterventionTrigger?.(message, type);

            // Auto-hide after 4 seconds
            setTimeout(() => {
              setShowCoachingTip(false);
            }, 4000);
          }
        }
      };

      // Integrate with fluency analysis
      integrateWithEnhancedRecorder(
        fluencyAnalyzerRef.current,
        audioContextRef.current,
        analyserRef.current,
        callbacks
      );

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
        payload: {
          timestamp: new Date().toISOString(),
          fluency_enabled: true,
          target_level: targetLevel
        }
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

      // Stop fluency analysis
      if (fluencyAnalyzerRef.current) {
        fluencyAnalyzerRef.current.stopRealTimeAnalysis();
      }
    }
  };

  const processRecording = async () => {
    setIsProcessing(true);
    setUploadProgress('Processing audio...');

    try {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });

      // Calculate basic pause ratio (legacy compatibility)
      setUploadProgress('Analyzing speech patterns...');
      const basicRatio = await calculateBasicPauseRatio(audioBlob);
      setPauseRatio(basicRatio);

      // Advanced fluency analysis
      if (fluencyAnalyzerRef.current) {
        setUploadProgress('Performing advanced fluency analysis...');
        const audioBuffer = await audioBlob.arrayBuffer();
        const audioContext = new AudioContext();
        const decodedBuffer = await audioContext.decodeAudioData(audioBuffer);

        const metrics = await fluencyAnalyzerRef.current.analyzeFluency(
          decodedBuffer,
          targetLevel
        );

        setFluencyMetrics(metrics);
        setWpmEstimate(Math.round(metrics.words_per_minute));

        // Log fluency analysis event
        await logEvent({
          attempt_id: attemptId,
          t: (Date.now() - startTimeRef.current) / 1000,
          type: 'fluency_analysis',
          item_id: itemId,
          payload: {
            fluency_metrics: metrics,
            cefr_assessment: fluencyAnalyzerRef.current.getCEFRFluencyAssessment(metrics),
            target_level: targetLevel,
            analysis_timestamp: new Date().toISOString()
          }
        });

        audioContext.close();
      }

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

      // Log basic pause ratio event (legacy compatibility)
      await logEvent({
        attempt_id: attemptId,
        t: (Date.now() - startTimeRef.current) / 1000,
        type: 'pause_ratio',
        item_id: itemId,
        payload: {
          pause_ratio: basicRatio,
          wpm_estimate: wpmEstimate || Math.round(120 * (1 - basicRatio)),
          duration_ms: Date.now() - startTimeRef.current,
          job_id: jobId,
          fluency_enhanced: true
        }
      });

      setUploadProgress('Analysis complete!');
      console.log('Recording processed:', {
        pauseRatio: basicRatio,
        storageKey,
        jobId,
        fluencyMetrics
      });

      if (onComplete && fluencyMetrics) {
        onComplete(basicRatio, storageKey, jobId, fluencyMetrics);
      }

    } catch (error) {
      console.error('Error processing recording:', error);
      setUploadProgress('');
      alert('Failed to process recording. Check console for details.');
    } finally {
      setIsProcessing(false);
      setTimeout(() => setUploadProgress(''), 3000);
    }
  };

  // Legacy pause ratio calculation for compatibility
  const calculateBasicPauseRatio = async (audioBlob: Blob): Promise<number> => {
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

  // Get CEFR level color for UI
  const getLevelColor = (level: CEFRLevel): string => {
    const colors = {
      A1: '#ff6b6b', A2: '#ff9f43',
      B1: '#feca57', B2: '#48dbfb',
      C1: '#0abde3', C2: '#006ba6'
    };
    return colors[level];
  };

  // Format fluency level for display
  const getFluencyLevelDisplay = (level: string): string => {
    const displays = {
      struggling: '😰 Struggling',
      developing: '📈 Developing',
      emerging: '🌱 Emerging',
      proficient: '✅ Proficient',
      advanced: '🎯 Advanced'
    };
    return displays[level as keyof typeof displays] || level;
  };

  return (
    <div style={{
      padding: '1rem',
      border: '2px solid #ddd',
      borderRadius: '8px',
      marginTop: '1rem',
      textAlign: 'center',
      position: 'relative'
    }}>
      <h3>Fluency-Enhanced Audio Recorder</h3>

      {/* Real-time coaching overlay */}
      {showCoachingTip && interventionMessage && (
        <div style={{
          position: 'absolute',
          top: '10px',
          left: '10px',
          right: '10px',
          backgroundColor: '#fff3cd',
          border: '1px solid #ffeaa7',
          borderRadius: '4px',
          padding: '8px',
          fontSize: '0.9rem',
          color: '#856404',
          zIndex: 10,
          animation: 'fadeIn 0.3s ease-in'
        }}>
          💡 <strong>Fluency Tip:</strong> {interventionMessage}
        </div>
      )}

      {isRecording && (
        <div style={{ marginBottom: '1rem', marginTop: showCoachingTip ? '60px' : '0' }}>
          <div style={{
            fontSize: '2rem',
            color: '#ff0000',
            marginBottom: '0.5rem'
          }}>
            ⏺ Recording...
          </div>
          <div style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>
            Time left: {timeLeft}s
          </div>

          {/* Real-time fluency display */}
          {realTimeState && enableRealTimeCoaching && (
            <div style={{
              backgroundColor: '#f8f9fa',
              border: '1px solid #dee2e6',
              borderRadius: '4px',
              padding: '10px',
              marginBottom: '1rem',
              fontSize: '0.9rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-around' }}>
                <div>
                  <strong>Current WPM:</strong><br />
                  <span style={{ color: realTimeState.current_wpm < 60 ? '#dc3545' : '#28a745' }}>
                    {Math.round(realTimeState.current_wpm)}
                  </span>
                </div>
                <div>
                  <strong>Pause Ratio:</strong><br />
                  <span style={{ color: realTimeState.running_pause_ratio > 0.5 ? '#dc3545' : '#28a745' }}>
                    {(realTimeState.running_pause_ratio * 100).toFixed(1)}%
                  </span>
                </div>
                <div>
                  <strong>Flow:</strong><br />
                  <span style={{ color: realTimeState.should_intervene ? '#ffc107' : '#28a745' }}>
                    {realTimeState.should_intervene ? '⚠️' : '✅'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {isProcessing && (
        <div style={{ marginBottom: '1rem', color: '#666' }}>
          <div className="spinner" style={{ marginBottom: '0.5rem' }}>⏳</div>
          {uploadProgress}
        </div>
      )}

      {/* Enhanced results display */}
      {fluencyMetrics && (
        <div style={{
          marginBottom: '1rem',
          textAlign: 'left',
          backgroundColor: '#f8f9fa',
          border: '1px solid #dee2e6',
          borderRadius: '4px',
          padding: '15px'
        }}>
          <h4 style={{ marginTop: 0, textAlign: 'center' }}>Fluency Analysis Results</h4>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
            {/* Overall Score */}
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '5px' }}>
                Overall Score
              </div>
              <div style={{
                fontSize: '2rem',
                color: getLevelColor(fluencyMetrics.predicted_cefr_level),
                fontWeight: 'bold'
              }}>
                {fluencyMetrics.predicted_cefr_level}
              </div>
              <div style={{ fontSize: '0.9rem', color: '#666' }}>
                {getFluencyLevelDisplay(fluencyMetrics.fluency_level)}
              </div>
            </div>

            {/* Speed Metrics */}
            <div>
              <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>Speed & Flow</div>
              <div>WPM: <strong>{Math.round(fluencyMetrics.words_per_minute)}</strong></div>
              <div>Pause Ratio: <strong>{(fluencyMetrics.pause_ratio * 100).toFixed(1)}%</strong></div>
              <div>Flow Score: <strong>{(fluencyMetrics.flow_score * 100).toFixed(0)}%</strong></div>
            </div>

            {/* Rhythm Analysis */}
            <div>
              <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>Rhythm & Timing</div>
              <div>Consistency: <strong>{(fluencyMetrics.rhythm_analysis.consistency * 100).toFixed(0)}%</strong></div>
              <div>Disfluency Rate: <strong>{fluencyMetrics.disfluency_rate.toFixed(1)}/min</strong></div>
              <div>Avg Pause: <strong>{fluencyMetrics.avg_pause_length.toFixed(1)}s</strong></div>
            </div>
          </div>

          {/* Improvement suggestions */}
          {fluencyMetrics.intervention_triggers.length > 0 && (
            <div style={{ marginTop: '15px' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>💡 Suggestions for Improvement:</div>
              <ul style={{ margin: 0, paddingLeft: '20px' }}>
                {fluencyMetrics.intervention_triggers.slice(0, 2).map((trigger, index) => (
                  <li key={index} style={{ marginBottom: '5px', fontSize: '0.9rem' }}>
                    {trigger.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Legacy display for compatibility */}
      {pauseRatio !== null && !fluencyMetrics && (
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
          `Click to start a ${duration}-second recording with fluency analysis (Target: ${targetLevel})`}
        {!isRecording && !isProcessing && (pauseRatio !== null || fluencyMetrics !== null) &&
          'Recording complete! Advanced fluency analysis ready.'}
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}