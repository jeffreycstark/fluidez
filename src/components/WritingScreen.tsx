import { useState, useEffect, useRef } from 'react';
import { supabase, saveAttempt, logEvent, completeAttempt } from '../lib/supabase';
import writingPrompts from '../items/writing.json';

interface WritingPrompt {
  id: string;
  type: string;
  title: string;
  instructions: string;
  difficulty: number;
  timeLimit: number;
  requirements: {
    minWords: number;
    maxWords: number;
    allowedFormats: string[];
    maxFileSize: number;
  };
  rubric: Record<string, number>;
  points: number;
}

export function WritingScreen() {
  const [currentPromptIndex, setCurrentPromptIndex] = useState(0);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [submissions, setSubmissions] = useState<Map<string, string>>(new Map());
  const [isComplete, setIsComplete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const prompts = writingPrompts.prompts as WritingPrompt[];
  const currentPrompt = prompts[currentPromptIndex];

  // Initialize session
  useEffect(() => {
    initializeSession();
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  // Timer for current prompt
  useEffect(() => {
    if (currentPrompt && attemptId && !uploaded) {
      setTimeRemaining(currentPrompt.timeLimit * 60);

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      timerRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            handleTimeUp();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [currentPromptIndex, attemptId, uploaded]);

  const initializeSession = async () => {
    try {
      const attempt = {
        learner_id: 'user-' + Date.now(),
        started_at: new Date().toISOString(),
        meta: {
          type: 'writing',
          totalPrompts: prompts.length
        }
      };

      const savedAttempt = await saveAttempt(attempt);
      if (savedAttempt.id) {
        setAttemptId(savedAttempt.id);
        startTimeRef.current = Date.now();

        await logEvent({
          attempt_id: savedAttempt.id,
          t: 0,
          type: 'writing_session_started',
          payload: { totalPrompts: prompts.length }
        });
      }
    } catch (error) {
      console.error('Failed to initialize session:', error);
      setError('Failed to start writing session');
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    // Validate file type
    if (!currentPrompt.requirements.allowedFormats.includes(selectedFile.type)) {
      // Check for HEIC separately as it might come as different MIME type
      if (!selectedFile.name.toLowerCase().endsWith('.heic')) {
        setError(`Please upload an image file (JPEG, PNG, HEIC, or WebP)`);
        return;
      }
    }

    // Validate file size
    if (selectedFile.size > currentPrompt.requirements.maxFileSize) {
      const sizeMB = (currentPrompt.requirements.maxFileSize / 1024 / 1024).toFixed(1);
      setError(`File too large. Maximum size: ${sizeMB}MB`);
      return;
    }

    setFile(selectedFile);
    setError(null);

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreview(e.target?.result as string);
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleUpload = async () => {
    if (!file || !attemptId) return;

    setUploading(true);
    setError(null);

    try {
      // Generate storage key
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const extension = file.name.split('.').pop() || 'jpg';
      const storageKey = `writing/${attemptId}/${currentPrompt.id}_${timestamp}.${extension}`;

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('artifacts')
        .upload(storageKey, file, {
          contentType: file.type || 'image/jpeg',
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      // Log artifact
      await supabase
        .from('artifacts')
        .insert({
          attempt_id: attemptId,
          item_id: currentPrompt.id,
          kind: 'scan',
          storage_key: storageKey
        });

      // Log upload event
      await logEvent({
        attempt_id: attemptId,
        t: (Date.now() - startTimeRef.current) / 1000,
        type: 'writing_uploaded',
        item_id: currentPrompt.id,
        payload: {
          storageKey,
          fileSize: file.size,
          timeSpent: currentPrompt.timeLimit * 60 - timeRemaining
        }
      });

      // Log OCR placeholder event
      await logEvent({
        attempt_id: attemptId,
        t: (Date.now() - startTimeRef.current) / 1000,
        type: 'ocr_pending',
        item_id: currentPrompt.id,
        payload: {
          storageKey,
          status: 'queued',
          message: 'OCR processing will be performed server-side'
        }
      });

      setUploaded(true);
      const newSubmissions = new Map(submissions);
      newSubmissions.set(currentPrompt.id, storageKey);
      setSubmissions(newSubmissions);

      // Clear timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

    } catch (err) {
      console.error('Upload error:', err);
      setError('Failed to upload file. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleTimeUp = () => {
    if (!uploaded) {
      setError('Time is up! Please submit your work or move to the next prompt.');
    }
  };

  const handleNext = () => {
    if (currentPromptIndex < prompts.length - 1) {
      setCurrentPromptIndex(currentPromptIndex + 1);
      resetUploadState();
    } else {
      completeSession();
    }
  };

  const handleSkip = () => {
    handleNext();
  };

  const resetUploadState = () => {
    setFile(null);
    setPreview(null);
    setUploaded(false);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const completeSession = async () => {
    if (!attemptId) return;

    setIsComplete(true);
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    await logEvent({
      attempt_id: attemptId,
      t: (Date.now() - startTimeRef.current) / 1000,
      type: 'writing_session_completed',
      payload: {
        totalSubmissions: submissions.size,
        totalPrompts: prompts.length
      }
    });

    await completeAttempt(attemptId);
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isComplete) {
    return (
      <div style={{
        maxWidth: '800px',
        margin: '0 auto',
        padding: '2rem',
        textAlign: 'center'
      }}>
        <h1>Writing Session Complete!</h1>
        <div style={{
          padding: '2rem',
          backgroundColor: '#f8f9fa',
          borderRadius: '12px',
          marginTop: '2rem'
        }}>
          <h2>📝 Session Summary</h2>
          <p style={{ fontSize: '1.2rem', marginTop: '1rem' }}>
            You submitted {submissions.size} out of {prompts.length} writing prompts
          </p>
          <p style={{ marginTop: '1rem', color: '#666' }}>
            All submissions have been saved and queued for OCR processing
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '2rem',
              padding: '0.75rem 2rem',
              fontSize: '1.1rem',
              backgroundColor: '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Start New Session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '2rem' }}>
      {/* Header */}
      <div style={{
        marginBottom: '2rem',
        padding: '1rem',
        backgroundColor: '#f8f9fa',
        borderRadius: '12px'
      }}>
        <h1>Writing Practice</h1>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: '1rem'
        }}>
          <div>
            Prompt {currentPromptIndex + 1} of {prompts.length} •
            <span style={{ marginLeft: '0.5rem', color: '#666' }}>
              Difficulty: {'⭐'.repeat(currentPrompt.difficulty)}
            </span>
          </div>
          <div style={{
            padding: '0.5rem 1rem',
            backgroundColor: timeRemaining < 60 ? '#ffebee' : '#e3f2fd',
            borderRadius: '6px',
            fontWeight: 'bold',
            color: timeRemaining < 60 ? '#c62828' : '#1976d2'
          }}>
            ⏱ {formatTime(timeRemaining)}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div style={{
        padding: '2rem',
        backgroundColor: 'white',
        borderRadius: '12px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <h2 style={{ marginBottom: '1rem', color: '#333' }}>
          {currentPrompt.title}
        </h2>

        <div style={{
          padding: '1rem',
          backgroundColor: '#f8f9fa',
          borderRadius: '8px',
          marginBottom: '1.5rem',
          lineHeight: '1.6'
        }}>
          <p>{currentPrompt.instructions}</p>
        </div>

        {/* Requirements */}
        <div style={{
          padding: '1rem',
          backgroundColor: '#fff3cd',
          borderRadius: '8px',
          marginBottom: '1.5rem'
        }}>
          <strong>Requirements:</strong>
          <ul style={{ margin: '0.5rem 0 0 1.5rem', padding: 0 }}>
            <li>Word count: {currentPrompt.requirements.minWords}-{currentPrompt.requirements.maxWords} words</li>
            <li>Time limit: {currentPrompt.timeLimit} minutes</li>
            <li>Write clearly and legibly on paper</li>
            <li>Take a photo or scan of your work</li>
          </ul>
        </div>

        {/* Upload Section */}
        {!uploaded ? (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              disabled={uploading}
              style={{ display: 'none' }}
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              style={{
                padding: '1rem 2rem',
                fontSize: '1.1rem',
                backgroundColor: '#2196F3',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: uploading ? 'not-allowed' : 'pointer',
                opacity: uploading ? 0.6 : 1
              }}
            >
              📷 {file ? 'Change Photo' : 'Select Photo of Your Writing'}
            </button>

            {file && (
              <>
                <button
                  onClick={handleUpload}
                  disabled={uploading}
                  style={{
                    padding: '1rem 2rem',
                    fontSize: '1.1rem',
                    backgroundColor: '#4CAF50',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: uploading ? 'not-allowed' : 'pointer',
                    opacity: uploading ? 0.6 : 1,
                    marginLeft: '1rem'
                  }}
                >
                  {uploading ? 'Uploading...' : 'Submit Writing'}
                </button>

                <button
                  onClick={() => {
                    setFile(null);
                    setPreview(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  disabled={uploading}
                  style={{
                    padding: '1rem',
                    fontSize: '1rem',
                    backgroundColor: '#dc3545',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    marginLeft: '1rem'
                  }}
                >
                  Remove
                </button>
              </>
            )}
          </div>
        ) : (
          <div style={{
            padding: '1rem',
            backgroundColor: '#e8f5e9',
            borderRadius: '8px',
            marginBottom: '1rem'
          }}>
            <strong>✅ Writing submitted successfully!</strong>
            <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
              Your handwritten work has been uploaded and queued for OCR processing.
            </p>
          </div>
        )}

        {/* Preview */}
        {preview && (
          <div style={{
            marginTop: '1.5rem',
            padding: '1rem',
            backgroundColor: '#f8f9fa',
            borderRadius: '8px'
          }}>
            <h3>Preview:</h3>
            <img
              src={preview}
              alt="Writing preview"
              style={{
                maxWidth: '100%',
                maxHeight: '400px',
                borderRadius: '8px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
              }}
            />
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{
            marginTop: '1rem',
            padding: '1rem',
            backgroundColor: '#ffebee',
            borderRadius: '8px',
            color: '#c62828',
            borderLeft: '4px solid #f44336'
          }}>
            {error}
          </div>
        )}

        {/* Navigation */}
        <div style={{
          marginTop: '2rem',
          display: 'flex',
          justifyContent: 'space-between'
        }}>
          <button
            onClick={handleSkip}
            style={{
              padding: '0.75rem 1.5rem',
              fontSize: '1rem',
              backgroundColor: '#6c757d',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Skip This Prompt
          </button>

          {uploaded && (
            <button
              onClick={handleNext}
              style={{
                padding: '0.75rem 2rem',
                fontSize: '1rem',
                backgroundColor: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer'
              }}
            >
              {currentPromptIndex < prompts.length - 1 ? 'Next Prompt →' : 'Finish Session'}
            </button>
          )}
        </div>
      </div>

      {/* Progress indicator */}
      <div style={{
        marginTop: '2rem',
        padding: '1rem',
        backgroundColor: '#f8f9fa',
        borderRadius: '8px'
      }}>
        <div style={{ marginBottom: '0.5rem' }}>
          <strong>Session Progress</strong>
        </div>
        <div style={{
          height: '8px',
          backgroundColor: '#e0e0e0',
          borderRadius: '4px',
          overflow: 'hidden'
        }}>
          <div style={{
            height: '100%',
            width: `${(submissions.size / prompts.length) * 100}%`,
            backgroundColor: '#4CAF50',
            transition: 'width 0.3s ease'
          }} />
        </div>
        <div style={{ marginTop: '0.5rem', fontSize: '0.9rem', color: '#666' }}>
          {submissions.size} of {prompts.length} prompts completed
        </div>
      </div>
    </div>
  );
}