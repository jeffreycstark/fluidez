import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0'
import { corsHeaders } from '../_shared/cors.ts'

interface RequestBody {
  path: string
  contentType?: string
  attemptId: string
  itemId?: string
  kind: 'audio' | 'scan' | 'ocr_text'
}

interface ProcessingJob {
  attempt_id: string
  path: string
  kind: string
  item_id?: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  metadata?: Record<string, any>
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey)

    // Get auth token from request
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Verify user authentication
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token)

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid authentication token' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Parse request body
    const body: RequestBody = await req.json()
    const { path, contentType = 'application/octet-stream', attemptId, itemId, kind } = body

    // Validate required fields
    if (!path || !attemptId || !kind) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: path, attemptId, kind' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Validate path format (prevent directory traversal)
    if (path.includes('..') || !path.match(/^[a-zA-Z0-9\/_\-\.]+$/)) {
      return new Response(
        JSON.stringify({ error: 'Invalid path format' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Generate signed upload URL (valid for 60 seconds)
    const { data: signedUrlData, error: signedUrlError } = await supabaseClient
      .storage
      .from('artifacts')
      .createSignedUploadUrl(path, {
        upsert: false
      })

    if (signedUrlError || !signedUrlData) {
      console.error('Error creating signed URL:', signedUrlError)
      return new Response(
        JSON.stringify({ error: 'Failed to create signed upload URL' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Create processing job entry
    const jobData: ProcessingJob = {
      attempt_id: attemptId,
      path,
      kind,
      item_id: itemId,
      status: 'pending',
      metadata: {
        user_id: user.id,
        content_type: contentType,
        created_at: new Date().toISOString()
      }
    }

    const { data: job, error: jobError } = await supabaseClient
      .from('processing_jobs')
      .insert(jobData)
      .select()
      .single()

    if (jobError) {
      console.error('Error creating processing job:', jobError)
      // Still return the signed URL even if job creation fails
      // The upload should succeed, we can retry job creation later
    }

    // Return signed URL and job ticket
    return new Response(
      JSON.stringify({
        signedUrl: signedUrlData.signedUrl,
        token: signedUrlData.token,
        path: signedUrlData.path,
        jobId: job?.id || null,
        expiresIn: 60 // seconds
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Edge function error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})