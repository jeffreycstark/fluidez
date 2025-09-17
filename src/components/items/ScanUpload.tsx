import { useState, useRef } from 'react';
import { supabase, logArtifact } from '../../lib/supabase';

export interface ScanUploadProps {
  id: string;
  title: string;
  instructions: string;
  attemptId: string;
  requirements?: {
    allowedFormats?: string[];
    maxFileSize?: number;
    minWords?: number;
    maxWords?: number;
  };
  onSubmit: (storageKey: string, success: boolean) => void;
  disabled?: boolean;
}

export function ScanUpload({
  id,
  title,
  instructions,
  attemptId,
  requirements,
  onSubmit,
  disabled
}: ScanUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    // Validate file type
    if (requirements?.allowedFormats) {
      if (!requirements.allowedFormats.includes(selectedFile.type)) {
        setError(`Invalid file type. Allowed: ${requirements.allowedFormats.join(', ')}`);
        return;
      }
    }

    // Validate file size
    if (requirements?.maxFileSize) {
      if (selectedFile.size > requirements.maxFileSize) {
        const sizeMB = (requirements.maxFileSize / 1024 / 1024).toFixed(1);
        setError(`File too large. Maximum size: ${sizeMB}MB`);
        return;
      }
    }

    setFile(selectedFile);
    setError(null);

    // Create preview for images
    if (selectedFile.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreview(e.target?.result as string);
      };
      reader.readAsDataURL(selectedFile);
    } else {
      setPreview(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setError(null);

    try {
      // Generate storage key
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const extension = file.name.split('.').pop();
      const storageKey = `scans/${attemptId}/${id}_${timestamp}.${extension}`;

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('artifacts')
        .upload(storageKey, file, {
          contentType: file.type,
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      // Log artifact in database
      await logArtifact({
        attempt_id: attemptId,
        item_id: id,
        kind: 'scan',
        storage_key: storageKey
      });

      setUploaded(true);
      onSubmit(storageKey, true);

    } catch (err) {
      console.error('Upload error:', err);
      setError('Failed to upload file. Please try again.');
      onSubmit('', false);
    } finally {
      setUploading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPreview(null);
    setUploaded(false);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div style={{
      padding: '1.5rem',
      backgroundColor: '#f8f9fa',
      borderRadius: '12px',
      marginBottom: '1rem'
    }}>
      <h3 style={{ marginBottom: '0.5rem', color: '#333' }}>{title}</h3>

      <div style={{
        padding: '1rem',
        backgroundColor: 'white',
        borderRadius: '8px',
        marginBottom: '1rem',
        lineHeight: '1.6'
      }}>
        <p>{instructions}</p>

        {requirements && (
          <div style={{
            marginTop: '1rem',
            padding: '0.75rem',
            backgroundColor: '#FFF3CD',
            borderRadius: '6px',
            fontSize: '0.9rem'
          }}>
            <strong>Requirements:</strong>
            <ul style={{ margin: '0.5rem 0 0 1.5rem', padding: 0 }}>
              {requirements.minWords && (
                <li>Minimum {requirements.minWords} words</li>
              )}
              {requirements.maxWords && (
                <li>Maximum {requirements.maxWords} words</li>
              )}
              {requirements.allowedFormats && (
                <li>Formats: {requirements.allowedFormats.map(f =>
                  f.replace('image/', '').replace('application/', '')
                ).join(', ')}</li>
              )}
              {requirements.maxFileSize && (
                <li>Max size: {(requirements.maxFileSize / 1024 / 1024).toFixed(1)}MB</li>
              )}
            </ul>
          </div>
        )}
      </div>

      {!uploaded && (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept={requirements?.allowedFormats?.join(',')}
            onChange={handleFileSelect}
            disabled={disabled || uploading}
            style={{ display: 'none' }}
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading}
            style={{
              padding: '0.75rem 1.5rem',
              fontSize: '1rem',
              backgroundColor: '#6C757D',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: disabled || uploading ? 'not-allowed' : 'pointer',
              opacity: disabled || uploading ? 0.6 : 1,
              marginRight: '1rem'
            }}
          >
            {file ? 'Change File' : 'Select File'}
          </button>

          {file && !uploaded && (
            <>
              <button
                onClick={handleUpload}
                disabled={disabled || uploading}
                style={{
                  padding: '0.75rem 2rem',
                  fontSize: '1rem',
                  backgroundColor: '#2196F3',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: disabled || uploading ? 'not-allowed' : 'pointer',
                  opacity: disabled || uploading ? 0.6 : 1,
                  marginRight: '1rem'
                }}
              >
                {uploading ? 'Uploading...' : 'Upload'}
              </button>

              <button
                onClick={handleReset}
                disabled={uploading}
                style={{
                  padding: '0.75rem 1rem',
                  fontSize: '1rem',
                  backgroundColor: '#DC3545',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: uploading ? 'not-allowed' : 'pointer',
                  opacity: uploading ? 0.6 : 1
                }}
              >
                Remove
              </button>
            </>
          )}
        </div>
      )}

      {file && (
        <div style={{
          marginTop: '1rem',
          padding: '1rem',
          backgroundColor: 'white',
          borderRadius: '8px',
          border: '1px solid #dee2e6'
        }}>
          <strong>Selected File:</strong> {file.name} ({(file.size / 1024).toFixed(1)}KB)

          {preview && (
            <div style={{ marginTop: '1rem' }}>
              <img
                src={preview}
                alt="Preview"
                style={{
                  maxWidth: '100%',
                  maxHeight: '300px',
                  borderRadius: '8px'
                }}
              />
            </div>
          )}
        </div>
      )}

      {error && (
        <div style={{
          marginTop: '1rem',
          padding: '0.75rem',
          backgroundColor: '#FFEBEE',
          borderRadius: '6px',
          color: '#C62828',
          borderLeft: '4px solid #f44336'
        }}>
          {error}
        </div>
      )}

      {uploaded && (
        <div style={{
          marginTop: '1rem',
          padding: '1rem',
          backgroundColor: '#E8F5E9',
          borderRadius: '8px',
          borderLeft: '4px solid #4CAF50'
        }}>
          <strong>✓ File uploaded successfully!</strong>
          <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
            Your submission has been saved.
          </p>
        </div>
      )}
    </div>
  );
}