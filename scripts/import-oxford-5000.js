#!/usr/bin/env node
/**
 * Import Oxford 5000 vocabulary into Supabase database
 *
 * Usage:
 * 1. Place your Oxford 5000 data in a CSV/JSON file
 * 2. Update the filepath and format in this script
 * 3. Run: node scripts/import-oxford-5000.js
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_KEY environment variables');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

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
 * Parse Oxford 5000 data from CSV format
 * Expected format: word,cefr_level,pos (simplified Oxford format)
 * OR: word,cefr_level,definition,example,part_of_speech (full format)
 */
function parseCSV(csvPath) {
  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n').filter(line => line.trim());
  const headers = lines[0].toLowerCase().split(',').map(h => h.trim());

  return lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    const item = {};
    headers.forEach((header, index) => {
      item[header] = values[index] || '';
    });

    // Handle 'pos' field as 'part_of_speech' for consistency
    if (item.pos && !item.part_of_speech) {
      item.part_of_speech = item.pos;
    }

    return item;
  });
}

/**
 * Parse Oxford 5000 data from JSON format
 * Expected format: [{ word, cefr_level, definition, example, part_of_speech }]
 */
function parseJSON(jsonPath) {
  const content = fs.readFileSync(jsonPath, 'utf-8');
  return JSON.parse(content);
}

/**
 * Transform Oxford word data to database format
 */
function transformToDBFormat(word, index) {
  const cefrLevel = word.cefr_level || word.level || 'A1';
  const difficulty = CEFR_TO_DIFFICULTY[cefrLevel.toUpperCase()] || 1;

  return {
    id: `oxford_${cefrLevel.toLowerCase()}_${word.word.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${index}`,
    type: 'word',
    content: word.word,
    difficulty: difficulty,
    meta: {
      source: 'oxford_5000',
      cefr_level: cefrLevel.toUpperCase(),
      definition: word.definition || '',
      example: word.example || '',
      part_of_speech: word.part_of_speech || word.pos || '',
      pronunciation: word.pronunciation || '',
      frequency_rank: word.rank || index + 1,
      topics: word.topics || [],
      collocations: word.collocations || [],
      synonyms: word.synonyms || [],
      translation: word.translation || ''
    }
  };
}

/**
 * Import words in batches to avoid timeout
 */
async function importBatch(words, batchSize = 100) {
  const results = {
    success: 0,
    failed: 0,
    errors: []
  };

  for (let i = 0; i < words.length; i += batchSize) {
    const batch = words.slice(i, i + batchSize);
    console.log(`Importing batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(words.length/batchSize)} (${batch.length} words)...`);

    try {
      const { data, error } = await supabase
        .from('items')
        .upsert(batch, {
          onConflict: 'id',
          ignoreDuplicates: false
        });

      if (error) {
        console.error(`Batch error:`, error);
        results.failed += batch.length;
        results.errors.push(error);
      } else {
        results.success += batch.length;
        console.log(`✓ Batch imported successfully`);
      }
    } catch (err) {
      console.error(`Unexpected error:`, err);
      results.failed += batch.length;
      results.errors.push(err);
    }

    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  return results;
}

/**
 * Main import function
 */
async function importOxford5000(filePath) {
  console.log('Starting Oxford 5000 import...');
  console.log(`Reading from: ${filePath}`);

  let words;

  // Determine file format and parse
  if (filePath.endsWith('.csv')) {
    words = parseCSV(filePath);
  } else if (filePath.endsWith('.json')) {
    words = parseJSON(filePath);
  } else {
    console.error('Unsupported file format. Please use CSV or JSON.');
    process.exit(1);
  }

  console.log(`Found ${words.length} words to import`);

  // Group by CEFR level for statistics
  const levelCounts = {};
  words.forEach(word => {
    const level = (word.cefr_level || word.level || 'A1').toUpperCase();
    levelCounts[level] = (levelCounts[level] || 0) + 1;
  });

  console.log('Distribution by CEFR level:');
  Object.entries(levelCounts).sort().forEach(([level, count]) => {
    console.log(`  ${level}: ${count} words`);
  });

  // Transform to database format
  const dbItems = words.map((word, index) => transformToDBFormat(word, index));

  // Import to database
  console.log('\nImporting to database...');
  const results = await importBatch(dbItems);

  // Summary
  console.log('\n=== Import Summary ===');
  console.log(`✓ Successfully imported: ${results.success} words`);
  if (results.failed > 0) {
    console.log(`✗ Failed: ${results.failed} words`);
    console.log('Errors:', results.errors);
  }
  console.log(`Total completion: ${Math.round(results.success / words.length * 100)}%`);
}

/**
 * Sample data generator for testing
 * Creates a sample Oxford 5000 JSON file if you don't have the real data yet
 */
function generateSampleData(outputPath) {
  const sampleWords = [
    // A1 words
    { word: 'hello', cefr_level: 'A1', definition: 'used as a greeting', example: 'Hello, how are you?', part_of_speech: 'interjection' },
    { word: 'book', cefr_level: 'A1', definition: 'a written text that can be published', example: 'I read a book yesterday.', part_of_speech: 'noun' },
    { word: 'go', cefr_level: 'A1', definition: 'to move or travel', example: 'I go to school every day.', part_of_speech: 'verb' },

    // A2 words
    { word: 'because', cefr_level: 'A2', definition: 'for the reason that', example: 'I stayed home because I was sick.', part_of_speech: 'conjunction' },
    { word: 'difficult', cefr_level: 'A2', definition: 'not easy', example: 'This exercise is difficult.', part_of_speech: 'adjective' },

    // B1 words
    { word: 'achieve', cefr_level: 'B1', definition: 'to succeed in doing something', example: 'She achieved her goal.', part_of_speech: 'verb' },
    { word: 'environment', cefr_level: 'B1', definition: 'the natural world', example: 'We must protect the environment.', part_of_speech: 'noun' },

    // B2 words
    { word: 'substantial', cefr_level: 'B2', definition: 'large in size, value or importance', example: 'The project requires substantial funding.', part_of_speech: 'adjective' },
    { word: 'contribute', cefr_level: 'B2', definition: 'to give something to help achieve', example: 'Everyone contributed to the success.', part_of_speech: 'verb' },

    // C1 words
    { word: 'nonetheless', cefr_level: 'C1', definition: 'despite what has been said', example: 'The task was difficult; nonetheless, we completed it.', part_of_speech: 'adverb' },
    { word: 'paradigm', cefr_level: 'C1', definition: 'a model or pattern', example: 'This represents a paradigm shift.', part_of_speech: 'noun' },

    // C2 words
    { word: 'ubiquitous', cefr_level: 'C2', definition: 'present everywhere', example: 'Smartphones have become ubiquitous.', part_of_speech: 'adjective' },
    { word: 'paradoxical', cefr_level: 'C2', definition: 'seemingly contradictory', example: 'It may seem paradoxical, but it\'s true.', part_of_speech: 'adjective' }
  ];

  fs.writeFileSync(outputPath, JSON.stringify(sampleWords, null, 2));
  console.log(`Sample data generated at: ${outputPath}`);
  return outputPath;
}

// CLI execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);

  if (args.includes('--generate-sample')) {
    const samplePath = path.join(__dirname, 'oxford-5000-sample.json');
    generateSampleData(samplePath);
    console.log('\nYou can now test the import with:');
    console.log(`node scripts/import-oxford-5000.js ${samplePath}`);
  } else if (args.length === 0) {
    console.log('Usage:');
    console.log('  node scripts/import-oxford-5000.js <path-to-oxford-5000-file>');
    console.log('  node scripts/import-oxford-5000.js --generate-sample');
    console.log('\nSupported formats: CSV, JSON');
    console.log('\nExpected CSV columns: word, cefr_level, definition, example, part_of_speech');
    console.log('Expected JSON structure: [{ word, cefr_level, definition, example, part_of_speech }]');
  } else {
    const filePath = path.resolve(args[0]);
    if (!fs.existsSync(filePath)) {
      console.error(`File not found: ${filePath}`);
      process.exit(1);
    }
    importOxford5000(filePath).catch(console.error);
  }
}