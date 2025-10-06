import { supabase } from './supabase';

interface SignedUploadResponse {
  signedUrl: string;
  token: string;
  path: string;
  jobId: string | null;
  expiresIn: number;
}

interface UploadOptions {
  attemptId: string;
  itemId?: string;
  kind: 'audio' | 'scan' | 'ocr_text';
  contentType?: string;
}

/**
 * Request a signed upload URL from the Edge Function
 */
export async function getSignedUploadUrl(
  path: string,
  options: UploadOptions
): Promise<SignedUploadResponse> {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    throw new Error('No authenticated session');
  }

  const response = await supabase.functions.invoke('sign-upload', {
    body: {
      path,
      contentType: options.contentType || 'application/octet-stream',
      attemptId: options.attemptId,
      itemId: options.itemId,
      kind: options.kind
    }
  });

  if (response.error) {
    throw response.error;
  }

  return response.data as SignedUploadResponse;
}

/**
 * Upload a file using a signed URL
 */
export async function uploadWithSignedUrl(
  signedUrl: string,
  file: File | Blob,
  contentType?: string
): Promise<void> {
  const response = await fetch(signedUrl, {
    method: 'PUT',
    body: file,
    headers: {
      'Content-Type': contentType || file.type || 'application/octet-stream'
    }
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Upload failed: ${response.status} - ${errorText}`);
  }
}

/**
 * Complete upload flow: get signed URL and upload file
 */
export async function signedUpload(
  file: File | Blob,
  path: string,
  options: UploadOptions
): Promise<{ path: string; jobId: string | null }> {
  try {
    // Step 1: Get signed upload URL
    const { signedUrl, jobId } = await getSignedUploadUrl(path, {
      ...options,
      contentType: file.type || options.contentType
    });

    // Step 2: Upload file using signed URL
    await uploadWithSignedUrl(signedUrl, file, file.type);

    // Step 3: Log artifact in database
    await supabase
      .from('artifacts')
      .insert({
        attempt_id: options.attemptId,
        item_id: options.itemId,
        kind: options.kind,
        storage_key: path
      });

    return { path, jobId };
  } catch (error) {
    console.error('Signed upload failed:', error);
    throw error;
  }
}

/**
 * Check the status of a processing job
 */
export async function getJobStatus(jobId: string) {
  const { data, error } = await supabase
    .from('processing_jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Poll job status until completion
 */
export async function waitForJob(
  jobId: string,
  maxAttempts = 60,
  intervalMs = 2000
): Promise<any> {
  for (let i = 0; i < maxAttempts; i++) {
    const job = await getJobStatus(jobId);

    if (job.status === 'completed') {
      return job.result;
    }

    if (job.status === 'failed') {
      throw new Error(job.error || 'Job processing failed');
    }

    // Wait before next poll
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }

  throw new Error('Job processing timeout');
}