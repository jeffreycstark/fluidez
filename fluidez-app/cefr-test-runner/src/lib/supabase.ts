import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Missing Supabase environment variables');
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
);

// Types
export interface Attempt {
  id?: string;
  learner_id: string;
  started_at?: string;
  finished_at?: string | null;
  meta?: Record<string, any>;
}

// Save attempt function
export async function saveAttempt(attempt: Omit<Attempt, 'id' | 'started_at'>) {
  const { data, error } = await supabase
    .from('attempts')
    .upsert({
      ...attempt,
      started_at: new Date().toISOString()
    })
    .select()
    .single();

  if (error) {
    console.error('Error saving attempt:', error);
    throw error;
  }

  return data;
}