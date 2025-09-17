import { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from './supabase';

export interface NLPMetrics {
  ttr: number; // Type-Token Ratio
  repeated_words: string[];
  word_frequency: Record<string, number>;
  vocabulary_diversity: number;
  pause_ratio?: number;
  wpm?: number;
  sentiment?: string;
  complexity_score?: number;
}

export interface MetricsEvent {
  id: string;
  attempt_id: string;
  type: string;
  payload: {
    nlp_metrics?: NLPMetrics;
    transcript?: string;
    recommendations?: string[];
    [key: string]: any;
  };
}

type MetricsCallback = (metrics: NLPMetrics, event: MetricsEvent) => void;
type EventCallback = (event: MetricsEvent) => void;

class RealtimeSubscriptionManager {
  private channels: Map<string, RealtimeChannel> = new Map();
  private callbacks: Map<string, Set<MetricsCallback | EventCallback>> = new Map();

  /**
   * Subscribe to events for a specific attempt
   */
  subscribeToAttempt(
    attemptId: string,
    callback: EventCallback,
    eventTypes?: string[]
  ): () => void {
    const channelName = `attempt-${attemptId}`;

    // Get or create channel
    let channel = this.channels.get(channelName);

    if (!channel) {
      channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'events',
            filter: `attempt_id=eq.${attemptId}`
          },
          (payload: RealtimePostgresChangesPayload<any>) => {
            const event = payload.new as MetricsEvent;

            // Filter by event type if specified
            if (eventTypes && !eventTypes.includes(event.type)) {
              return;
            }

            // Notify all callbacks for this channel
            const callbacks = this.callbacks.get(channelName) || new Set();
            callbacks.forEach(cb => {
              (cb as EventCallback)(event);
            });
          }
        )
        .subscribe();

      this.channels.set(channelName, channel);
      this.callbacks.set(channelName, new Set());
    }

    // Add callback
    const callbacks = this.callbacks.get(channelName)!;
    callbacks.add(callback);

    // Return unsubscribe function
    return () => {
      callbacks.delete(callback);

      // Clean up channel if no more callbacks
      if (callbacks.size === 0) {
        channel?.unsubscribe();
        this.channels.delete(channelName);
        this.callbacks.delete(channelName);
      }
    };
  }

  /**
   * Subscribe specifically to NLP metrics events
   */
  subscribeToNLPMetrics(
    attemptId: string,
    callback: MetricsCallback
  ): () => void {
    return this.subscribeToAttempt(
      attemptId,
      (event) => {
        if (event.type === 'nlp_metrics' && event.payload.nlp_metrics) {
          callback(event.payload.nlp_metrics, event);
        }
      },
      ['nlp_metrics', 'transcription_completed']
    );
  }

  /**
   * Clean up all subscriptions
   */
  cleanup() {
    this.channels.forEach(channel => channel.unsubscribe());
    this.channels.clear();
    this.callbacks.clear();
  }
}

// Singleton instance
export const realtimeManager = new RealtimeSubscriptionManager();

/**
 * Helper hook for React components
 */
export function useRealtimeMetrics(
  attemptId: string | null,
  onMetrics: (metrics: NLPMetrics, event: MetricsEvent) => void
) {
  if (!attemptId) return;

  const unsubscribe = realtimeManager.subscribeToNLPMetrics(attemptId, onMetrics);
  return unsubscribe;
}