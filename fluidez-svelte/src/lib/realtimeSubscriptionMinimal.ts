// Minimal version to fix import issues

export interface NLPMetrics {
  ttr: number;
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

// Mock manager for now
export const realtimeManager = {
  subscribeToNLPMetrics: (attemptId: string, callback: (metrics: NLPMetrics) => void) => {
    console.log('Mock realtime manager - subscribeToNLPMetrics called');
    return () => console.log('Mock unsubscribe');
  },
  cleanup: () => console.log('Mock cleanup')
};