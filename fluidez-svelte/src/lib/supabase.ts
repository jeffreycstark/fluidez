import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client from environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Database table types
export interface Attempt {
  id?: string;
  learner_id: string;
  started_at?: string;
  finished_at?: string | null;
  meta?: Record<string, any>;
}

export interface Event {
  id?: number;
  attempt_id: string;
  t: number;  // Time offset in seconds
  type: string;
  item_id?: string | null;
  payload?: Record<string, any>;
}

export interface Artifact {
  id?: number;
  attempt_id: string;
  item_id?: string | null;
  kind: 'audio' | 'scan' | 'ocr_text';
  storage_key: string;
  created_at?: string;
}

export interface Item {
  id: string;
  type: 'word' | 'phrase' | 'sentence';
  content: string;
  difficulty?: number;
  meta?: Record<string, any>;
}

/**
 * Saves or updates an attempt in the attempts table
 * @param attempt - The attempt data to save
 * @returns The saved attempt or an error
 */
export async function saveAttempt(attempt: Attempt) {
  const { data, error } = await supabase
    .from('attempts')
    .upsert(attempt, {
      onConflict: 'id',
      ignoreDuplicates: false
    })
    .select()
    .single();

  if (error) {
    console.error('Error saving attempt:', error);
    throw error;
  }

  return data;
}

/**
 * Logs an event for a specific attempt
 * @param event - The event data to log
 * @returns The saved event or an error
 */
export async function logEvent(event: Event) {
  const { data, error } = await supabase
    .from('events')
    .insert(event)
    .select()
    .single();

  if (error) {
    console.error('Error logging event:', error);
    throw error;
  }

  return data;
}

/**
 * Logs multiple events in batch
 * @param events - Array of events to log
 * @returns The saved events or an error
 */
export async function logEvents(events: Event[]) {
  const { data, error } = await supabase
    .from('events')
    .insert(events)
    .select();

  if (error) {
    console.error('Error logging events:', error);
    throw error;
  }

  return data;
}

/**
 * Logs an artifact for a specific attempt
 * @param artifact - The artifact data to log
 * @returns The saved artifact or an error
 */
export async function logArtifact(artifact: Artifact) {
  const { data, error } = await supabase
    .from('artifacts')
    .insert(artifact)
    .select()
    .single();

  if (error) {
    console.error('Error logging artifact:', error);
    throw error;
  }

  return data;
}

/**
 * Gets all items from the database
 * @returns Array of items or an error
 */
export async function getItems() {
  const { data, error } = await supabase
    .from('items')
    .select('*')
    .order('difficulty', { ascending: true });

  if (error) {
    console.error('Error fetching items:', error);
    throw error;
  }

  return data;
}

/**
 * Gets events for a specific attempt
 * @param attemptId - The attempt ID to fetch events for
 * @returns Array of events or an error
 */
export async function getEventsByAttempt(attemptId: string) {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('attempt_id', attemptId)
    .order('t', { ascending: true });

  if (error) {
    console.error('Error fetching events:', error);
    throw error;
  }

  return data;
}

/**
 * Gets artifacts for a specific attempt
 * @param attemptId - The attempt ID to fetch artifacts for
 * @returns Array of artifacts or an error
 */
export async function getArtifactsByAttempt(attemptId: string) {
  const { data, error } = await supabase
    .from('artifacts')
    .select('*')
    .eq('attempt_id', attemptId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching artifacts:', error);
    throw error;
  }

  return data;
}

/**
 * Completes an attempt by setting finished_at
 * @param attemptId - The attempt ID to complete
 * @returns The updated attempt or an error
 */
export async function completeAttempt(attemptId: string) {
  const { data, error } = await supabase
    .from('attempts')
    .update({ finished_at: new Date().toISOString() })
    .eq('id', attemptId)
    .select()
    .single();

  if (error) {
    console.error('Error completing attempt:', error);
    throw error;
  }

  return data;
}