#!/usr/bin/env python3
"""
Whisper Worker - Processes audio files for transcription
Polls Supabase for pending audio jobs, transcribes with faster-whisper,
and stores results back in Supabase.
"""

import os
import sys
import time
import json
import tempfile
import logging
from datetime import datetime, timedelta
from typing import Optional, Dict, List, Any
import traceback

from supabase import create_client, Client
from faster_whisper import WhisperModel
import numpy as np

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Environment variables
SUPABASE_URL = os.getenv('SUPABASE_URL')
SUPABASE_SERVICE_KEY = os.getenv('SUPABASE_SERVICE_ROLE_KEY')
WHISPER_MODEL = os.getenv('WHISPER_MODEL', 'small')
DEVICE = os.getenv('DEVICE', 'cpu')  # 'cuda' for GPU
COMPUTE_TYPE = os.getenv('COMPUTE_TYPE', 'int8')  # 'float16' for GPU
POLL_INTERVAL = int(os.getenv('POLL_INTERVAL', '5'))  # seconds
BATCH_SIZE = int(os.getenv('BATCH_SIZE', '1'))

class WhisperWorker:
    def __init__(self):
        """Initialize the worker with Supabase client and Whisper model."""
        if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
            raise ValueError("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY")

        # Initialize Supabase client
        self.supabase: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)

        # Initialize Whisper model
        logger.info(f"Loading Whisper model: {WHISPER_MODEL} on {DEVICE}")
        self.model = WhisperModel(
            WHISPER_MODEL,
            device=DEVICE,
            compute_type=COMPUTE_TYPE,
            download_root="/app/models"
        )
        logger.info("Whisper model loaded successfully")

    def poll_jobs(self) -> List[Dict[str, Any]]:
        """Poll for pending audio processing jobs."""
        try:
            response = self.supabase.table('processing_jobs') \
                .select('*') \
                .eq('kind', 'audio') \
                .eq('status', 'pending') \
                .order('created_at', desc=False) \
                .limit(BATCH_SIZE) \
                .execute()

            return response.data
        except Exception as e:
            logger.error(f"Error polling jobs: {e}")
            return []

    def update_job_status(self, job_id: str, status: str,
                         result: Optional[Dict] = None,
                         error: Optional[str] = None):
        """Update job status in the database."""
        try:
            update_data = {
                'status': status,
                'updated_at': datetime.utcnow().isoformat()
            }

            if status == 'processing':
                update_data['started_at'] = datetime.utcnow().isoformat()
            elif status in ['completed', 'failed']:
                update_data['completed_at'] = datetime.utcnow().isoformat()

            if result:
                update_data['result'] = result
            if error:
                update_data['error'] = error

            self.supabase.table('processing_jobs') \
                .update(update_data) \
                .eq('id', job_id) \
                .execute()

        except Exception as e:
            logger.error(f"Error updating job {job_id}: {e}")

    def download_audio(self, storage_path: str) -> Optional[str]:
        """Download audio file from Supabase storage."""
        try:
            # Create temp file
            temp_file = tempfile.NamedTemporaryFile(
                suffix='.webm',
                delete=False
            )

            # Download from storage
            response = self.supabase.storage \
                .from_('artifacts') \
                .download(storage_path)

            # Write to temp file
            temp_file.write(response)
            temp_file.close()

            return temp_file.name

        except Exception as e:
            logger.error(f"Error downloading {storage_path}: {e}")
            return None

    def transcribe_audio(self, audio_path: str) -> Dict[str, Any]:
        """Transcribe audio using faster-whisper."""
        try:
            # Transcribe with word timestamps
            segments, info = self.model.transcribe(
                audio_path,
                beam_size=5,
                language='en',
                word_timestamps=True,
                vad_filter=True,
                vad_parameters=dict(
                    min_silence_duration_ms=500,
                    speech_pad_ms=400
                )
            )

            # Process segments and words
            full_transcript = []
            all_words = []
            total_words = 0

            for segment in segments:
                full_transcript.append(segment.text.strip())

                if segment.words:
                    for word in segment.words:
                        all_words.append({
                            'word': word.word.strip(),
                            'start': round(word.start, 3),
                            'end': round(word.end, 3),
                            'confidence': round(word.probability, 3) if word.probability else 1.0
                        })
                        total_words += 1

            # Calculate metrics
            duration = info.duration or 0
            transcript_text = ' '.join(full_transcript)

            # Calculate WPM (words per minute)
            wpm = round((total_words / duration) * 60) if duration > 0 else 0

            # Calculate pause ratio (simplified - time not speaking / total time)
            speaking_time = 0
            if all_words:
                speaking_time = sum(w['end'] - w['start'] for w in all_words)

            pause_ratio = 1 - (speaking_time / duration) if duration > 0 else 0
            pause_ratio = max(0, min(1, pause_ratio))  # Clamp between 0 and 1

            return {
                'success': True,
                'transcript': transcript_text,
                'duration': round(duration, 2),
                'language': info.language,
                'total_words': total_words,
                'wpm': wpm,
                'pause_ratio': round(pause_ratio, 3),
                'words': all_words[:500],  # Limit words to first 500 to avoid huge payloads
                'segments': [
                    {
                        'text': seg.text.strip(),
                        'start': round(seg.start, 3),
                        'end': round(seg.end, 3)
                    } for seg in list(segments)[:20]  # Limit segments
                ]
            }

        except Exception as e:
            logger.error(f"Error transcribing audio: {e}")
            return {
                'success': False,
                'error': str(e)
            }

    def save_results(self, job: Dict[str, Any], transcription: Dict[str, Any]):
        """Save transcription results to events table."""
        try:
            # Create event for transcription
            event_data = {
                'attempt_id': job['attempt_id'],
                'item_id': job.get('item_id'),
                't': 0,  # We don't have the exact time offset
                'type': 'transcription_completed',
                'payload': {
                    'job_id': job['id'],
                    'transcript': transcription['transcript'],
                    'duration': transcription['duration'],
                    'wpm': transcription['wpm'],
                    'pause_ratio': transcription['pause_ratio'],
                    'word_count': transcription['total_words'],
                    'language': transcription['language'],
                    'words': transcription['words'],  # Word-level timings
                    'segments': transcription['segments']  # Segment timings
                }
            }

            self.supabase.table('events').insert(event_data).execute()

            # Update job with results
            self.update_job_status(
                job['id'],
                'completed',
                result={
                    'transcript': transcription['transcript'],
                    'wpm': transcription['wpm'],
                    'pause_ratio': transcription['pause_ratio'],
                    'duration': transcription['duration'],
                    'word_count': transcription['total_words']
                }
            )

            logger.info(f"Saved results for job {job['id']}: WPM={transcription['wpm']}, Words={transcription['total_words']}")

        except Exception as e:
            logger.error(f"Error saving results: {e}")
            self.update_job_status(
                job['id'],
                'failed',
                error=f"Failed to save results: {str(e)}"
            )

    def process_job(self, job: Dict[str, Any]):
        """Process a single audio transcription job."""
        job_id = job['id']
        logger.info(f"Processing job {job_id}: {job['path']}")

        # Update status to processing
        self.update_job_status(job_id, 'processing')

        audio_file = None
        try:
            # Download audio
            audio_file = self.download_audio(job['path'])
            if not audio_file:
                raise Exception("Failed to download audio file")

            logger.info(f"Downloaded audio to {audio_file}")

            # Transcribe
            transcription = self.transcribe_audio(audio_file)

            if not transcription['success']:
                raise Exception(transcription.get('error', 'Transcription failed'))

            # Save results
            self.save_results(job, transcription)

            logger.info(f"Completed job {job_id} successfully")

        except Exception as e:
            error_msg = f"Job {job_id} failed: {str(e)}"
            logger.error(error_msg)
            logger.error(traceback.format_exc())
            self.update_job_status(job_id, 'failed', error=error_msg)

        finally:
            # Clean up temp file
            if audio_file and os.path.exists(audio_file):
                try:
                    os.unlink(audio_file)
                except:
                    pass

    def run(self):
        """Main worker loop."""
        logger.info("Starting Whisper worker...")

        while True:
            try:
                # Poll for jobs
                jobs = self.poll_jobs()

                if jobs:
                    logger.info(f"Found {len(jobs)} pending jobs")
                    for job in jobs:
                        self.process_job(job)
                else:
                    logger.debug(f"No pending jobs, sleeping for {POLL_INTERVAL}s")

                # Sleep between polls
                time.sleep(POLL_INTERVAL)

            except KeyboardInterrupt:
                logger.info("Worker stopped by user")
                break
            except Exception as e:
                logger.error(f"Unexpected error in main loop: {e}")
                logger.error(traceback.format_exc())
                time.sleep(POLL_INTERVAL * 2)  # Sleep longer on error

if __name__ == "__main__":
    try:
        worker = WhisperWorker()
        worker.run()
    except Exception as e:
        logger.error(f"Failed to start worker: {e}")
        sys.exit(1)