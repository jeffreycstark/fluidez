#!/usr/bin/env python3
"""
Local test script for Whisper transcription
Tests the transcription without Supabase integration
"""

import json
import sys

from faster_whisper import WhisperModel


def test_transcription(audio_file: str, model_size: str = "small"):
    """Test transcription on a local audio file."""

    print(f"Loading Whisper model: {model_size}")
    model = WhisperModel(model_size, device="cpu", compute_type="int8")

    print(f"Transcribing: {audio_file}")
    segments, info = model.transcribe(
        audio_file, beam_size=5, language="en", word_timestamps=True, vad_filter=True
    )

    # Process results
    full_transcript = []
    word_count = 0
    all_words = []

    for segment in segments:
        full_transcript.append(segment.text.strip())

        if segment.words:
            for word in segment.words:
                all_words.append(
                    {
                        "word": word.word.strip(),
                        "start": round(word.start, 3),
                        "end": round(word.end, 3),
                        "confidence": round(word.probability, 3) if word.probability else 1.0,
                    }
                )
                word_count += 1

    # Calculate metrics
    duration = info.duration or 0
    transcript_text = " ".join(full_transcript)
    wpm = round((word_count / duration) * 60) if duration > 0 else 0

    # Calculate pause ratio
    speaking_time = sum(w["end"] - w["start"] for w in all_words) if all_words else 0
    pause_ratio = 1 - (speaking_time / duration) if duration > 0 else 0

    # Print results
    print("\n" + "=" * 50)
    print("TRANSCRIPTION RESULTS")
    print("=" * 50)
    print(f"Duration: {duration:.2f} seconds")
    print(f"Language: {info.language}")
    print(f"Word Count: {word_count}")
    print(f"WPM: {wpm}")
    print(f"Pause Ratio: {pause_ratio:.1%}")
    print(f"\nTranscript:\n{transcript_text}")

    # Show first 10 words with timing
    print("\nFirst 10 words with timing:")
    for i, word in enumerate(all_words[:10]):
        print(
            f"  {i + 1}. '{word['word']}' [{word['start']:.2f}s - {word['end']:.2f}s] conf={word['confidence']:.2f}"
        )

    # Save full results to JSON
    results = {
        "transcript": transcript_text,
        "duration": duration,
        "word_count": word_count,
        "wpm": wpm,
        "pause_ratio": pause_ratio,
        "language": info.language,
        "words": all_words[:100],  # First 100 words
    }

    with open("transcription_results.json", "w") as f:
        json.dump(results, f, indent=2)

    print("\nFull results saved to transcription_results.json")

    return results


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python test_local.py <audio_file> [model_size]")
        print("Example: python test_local.py test.mp3 small")
        sys.exit(1)

    audio_file = sys.argv[1]
    model_size = sys.argv[2] if len(sys.argv) > 2 else "small"

    try:
        test_transcription(audio_file, model_size)
    except Exception as e:
        print(f"Error: {e}")
        sys.exit(1)
