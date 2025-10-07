#!/usr/bin/env node
/**
 * Generate SQL INSERT statements for Oxford 5000 vocabulary
 * This creates SQL that can be run directly in Supabase SQL Editor
 *
 * Usage: node scripts/generate-oxford-sql.js > oxford-vocabulary.sql
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// CEFR level to difficulty mapping
const CEFR_TO_DIFFICULTY = {
  'A1': 1,
  'A2': 2,
  'B1': 3,
  'B2': 4,
  'C1': 5,
  'C2': 6
};

/**
 * Parse Oxford 5000 CSV file
 */
function parseOxfordCSV(csvPath) {
  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n').filter(line => line.trim());

  // Skip header
  return lines.slice(1).map((line, index) => {
    const [word, cefr_level, pos] = line.split(',').map(s => s.trim());

    if (!word || !cefr_level) return null;

    return {
      word: word.toLowerCase(),
      cefr_level: cefr_level.toUpperCase(),
      part_of_speech: pos || 'unknown',
      index: index + 1
    };
  }).filter(Boolean);
}

/**
 * Generate SQL-safe string
 */
function sqlEscape(str) {
  if (str === null || str === undefined) return 'NULL';
  return "'" + String(str).replace(/'/g, "''") + "'";
}

/**
 * Generate SQL for a vocabulary item
 */
function generateSQL(item, index) {
  const difficulty = CEFR_TO_DIFFICULTY[item.cefr_level] || 3;
  const id = `oxford_${item.cefr_level.toLowerCase()}_${item.word.replace(/[^a-z0-9]/g, '_')}_${index}`;

  const meta = {
    source: 'oxford_5000',
    cefr_level: item.cefr_level,
    part_of_speech: item.part_of_speech,
    frequency_rank: item.index,
    needs_definition: true, // Flag for later enrichment
    lemma: item.word // For now, store the word as its own lemma
  };

  return `(${sqlEscape(id)}, 'word', ${sqlEscape(item.word)}, ${difficulty}, ${sqlEscape(JSON.stringify(meta))})`;
}

/**
 * Add essential A1-B1 vocabulary (Oxford 3000 subset)
 */
function getBasicVocabulary() {
  // Common A1 words
  const a1Words = [
    { word: 'hello', pos: 'interjection' },
    { word: 'goodbye', pos: 'interjection' },
    { word: 'please', pos: 'adverb' },
    { word: 'thank', pos: 'verb' },
    { word: 'yes', pos: 'adverb' },
    { word: 'no', pos: 'adverb' },
    { word: 'good', pos: 'adjective' },
    { word: 'bad', pos: 'adjective' },
    { word: 'big', pos: 'adjective' },
    { word: 'small', pos: 'adjective' },
    { word: 'go', pos: 'verb' },
    { word: 'come', pos: 'verb' },
    { word: 'have', pos: 'verb' },
    { word: 'be', pos: 'verb' },
    { word: 'do', pos: 'verb' },
    { word: 'make', pos: 'verb' },
    { word: 'take', pos: 'verb' },
    { word: 'give', pos: 'verb' },
    { word: 'get', pos: 'verb' },
    { word: 'know', pos: 'verb' },
    { word: 'think', pos: 'verb' },
    { word: 'see', pos: 'verb' },
    { word: 'want', pos: 'verb' },
    { word: 'use', pos: 'verb' },
    { word: 'find', pos: 'verb' },
    { word: 'tell', pos: 'verb' },
    { word: 'ask', pos: 'verb' },
    { word: 'work', pos: 'verb' },
    { word: 'call', pos: 'verb' },
    { word: 'try', pos: 'verb' }
  ];

  // Common A2 words
  const a2Words = [
    { word: 'because', pos: 'conjunction' },
    { word: 'although', pos: 'conjunction' },
    { word: 'however', pos: 'adverb' },
    { word: 'difficult', pos: 'adjective' },
    { word: 'easy', pos: 'adjective' },
    { word: 'important', pos: 'adjective' },
    { word: 'interesting', pos: 'adjective' },
    { word: 'beautiful', pos: 'adjective' },
    { word: 'understand', pos: 'verb' },
    { word: 'believe', pos: 'verb' },
    { word: 'remember', pos: 'verb' },
    { word: 'forget', pos: 'verb' },
    { word: 'decide', pos: 'verb' },
    { word: 'explain', pos: 'verb' },
    { word: 'suggest', pos: 'verb' }
  ];

  // Common B1 words
  const b1Words = [
    { word: 'achieve', pos: 'verb' },
    { word: 'advantage', pos: 'noun' },
    { word: 'approach', pos: 'verb' },
    { word: 'argument', pos: 'noun' },
    { word: 'benefit', pos: 'noun' },
    { word: 'challenge', pos: 'noun' },
    { word: 'compare', pos: 'verb' },
    { word: 'consider', pos: 'verb' },
    { word: 'contribute', pos: 'verb' },
    { word: 'develop', pos: 'verb' },
    { word: 'environment', pos: 'noun' },
    { word: 'experience', pos: 'noun' },
    { word: 'improvement', pos: 'noun' },
    { word: 'knowledge', pos: 'noun' },
    { word: 'opportunity', pos: 'noun' }
  ];

  const basicWords = [];

  a1Words.forEach((item, idx) => {
    basicWords.push({
      word: item.word,
      cefr_level: 'A1',
      part_of_speech: item.pos,
      index: idx + 1
    });
  });

  a2Words.forEach((item, idx) => {
    basicWords.push({
      word: item.word,
      cefr_level: 'A2',
      part_of_speech: item.pos,
      index: idx + 1
    });
  });

  b1Words.forEach((item, idx) => {
    basicWords.push({
      word: item.word,
      cefr_level: 'B1',
      part_of_speech: item.pos,
      index: idx + 1
    });
  });

  return basicWords;
}

// Main execution
function main() {
  const csvPath = path.join(__dirname, '..', 'inputs', 'oxford_5000_parsed.csv');

  console.log('-- Oxford 5000 Vocabulary Import SQL');
  console.log('-- Generated on', new Date().toISOString());
  console.log('-- This includes B2/C1 from Oxford 5000 plus basic A1-B1 vocabulary\n');

  // Parse Oxford 5000 CSV
  const oxfordWords = parseOxfordCSV(csvPath);
  console.log(`-- Found ${oxfordWords.length} words from Oxford 5000 (B2/C1)`);

  // Add basic vocabulary for lower levels
  const basicWords = getBasicVocabulary();
  console.log(`-- Adding ${basicWords.length} basic words for A1-B1 levels\n`);

  // Combine all words
  const allWords = [...basicWords, ...oxfordWords];

  // Generate SQL statements in batches
  const batchSize = 100;
  let totalInserted = 0;

  for (let i = 0; i < allWords.length; i += batchSize) {
    const batch = allWords.slice(i, i + batchSize);

    console.log(`-- Batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(allWords.length/batchSize)}`);
    console.log('INSERT INTO items (id, type, content, difficulty, meta) VALUES');

    const sqlValues = batch.map((word, idx) => {
      const isLast = idx === batch.length - 1;
      return generateSQL(word, totalInserted + idx + 1) + (isLast ? ';' : ',');
    });

    console.log(sqlValues.join('\n'));
    console.log();

    totalInserted += batch.length;
  }

  // Summary statistics
  console.log('-- Summary Statistics');
  const levelCounts = {};
  allWords.forEach(word => {
    levelCounts[word.cefr_level] = (levelCounts[word.cefr_level] || 0) + 1;
  });

  Object.entries(levelCounts).sort().forEach(([level, count]) => {
    console.log(`-- ${level}: ${count} words`);
  });

  console.log(`-- Total: ${allWords.length} words imported`);
  console.log('\n-- Note: Words are marked with needs_definition flag for later enrichment');
  console.log('-- Consider adding definitions, examples, and translations in a future update');
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}