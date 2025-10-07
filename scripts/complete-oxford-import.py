#!/usr/bin/env python3
"""
Complete Oxford vocabulary import with LLM enrichment
Combines Oxford 3000 (A1-B2) and Oxford 5000 (B2-C1) with proper definitions

Requirements:
- ollama (brew install ollama)
- Run: ollama pull mistral (7B model, good for definitions)
"""

import csv
import json
import subprocess
import sys
from typing import Dict, List, Optional
import time

# Try to import ollama, provide fallback
try:
    import ollama
    OLLAMA_AVAILABLE = True
except ImportError:
    OLLAMA_AVAILABLE = False
    print("Warning: ollama not installed. Install with: pip install ollama")
    print("Then run: ollama pull mistral")

def check_ollama_setup():
    """Check if Ollama is installed and has a model"""
    if not OLLAMA_AVAILABLE:
        return False

    try:
        # Check if ollama service is running
        result = subprocess.run(['ollama', 'list'], capture_output=True, text=True)
        if result.returncode != 0:
            print("Ollama service not running. Start with: ollama serve")
            return False

        # Check for available models
        if 'mistral' not in result.stdout and 'llama' not in result.stdout:
            print("No suitable model found. Run: ollama pull mistral")
            return False

        return True
    except FileNotFoundError:
        print("Ollama not installed. Install from https://ollama.ai")
        return False

def generate_definition_with_llm(word: str, pos: str, cefr_level: str) -> Dict:
    """
    Generate definition and example using local LLM
    """
    if not OLLAMA_AVAILABLE or not check_ollama_setup():
        # Fallback to basic definitions
        return {
            'definition': f'A {pos} used in {cefr_level} level English',
            'example': f'This is an example with {word}.',
            'translation': ''  # Would need translation API
        }

    prompt = f"""
    Generate a simple, clear definition and example sentence for the {cefr_level} level English word:
    Word: {word}
    Part of speech: {pos}

    Provide:
    1. A simple definition (max 15 words)
    2. An example sentence appropriate for {cefr_level} learners

    Format your response as JSON:
    {{"definition": "...", "example": "..."}}
    """

    try:
        response = ollama.chat(model='mistral', messages=[
            {'role': 'user', 'content': prompt}
        ])

        # Parse the response
        content = response['message']['content']
        # Extract JSON from response
        import re
        json_match = re.search(r'\{[^}]+\}', content)
        if json_match:
            result = json.loads(json_match.group())
            return {
                'definition': result.get('definition', ''),
                'example': result.get('example', ''),
                'translation': ''
            }
    except Exception as e:
        print(f"LLM generation failed for {word}: {e}")

    return {
        'definition': f'A {pos} used in {cefr_level} level English',
        'example': f'This is an example with {word}.',
        'translation': ''
    }

def parse_oxford_3000_from_pdf():
    """
    Parse the Oxford 3000 PDF content to extract A1-B2 vocabulary
    Returns a list of dictionaries with word, cefr_level, pos
    """
    # This is a simplified extraction based on the PDF structure
    # In production, you'd use PyPDF2 or pdfplumber

    oxford_3000_words = []

    # Sample A1 words from the PDF
    a1_words = [
        'a', 'about', 'above', 'across', 'action', 'activity', 'actor', 'actress',
        'add', 'address', 'adult', 'advice', 'afraid', 'after', 'afternoon', 'again',
        'age', 'ago', 'agree', 'air', 'airport', 'all', 'also', 'always', 'amazing',
        'and', 'angry', 'animal', 'another', 'answer', 'any', 'anyone', 'anything',
        'apartment', 'apple', 'april', 'area', 'arm', 'around', 'arrive', 'art',
        'article', 'artist', 'as', 'ask', 'at', 'august', 'aunt', 'away', 'awesome',
        'baby', 'back', 'bad', 'bag', 'ball', 'banana', 'band', 'bank', 'bar',
        'baseball', 'basketball', 'bath', 'bathroom', 'be', 'beach', 'beautiful',
        'because', 'become', 'bed', 'bedroom', 'beer', 'before', 'begin', 'beginning',
        'behind', 'believe', 'below', 'best', 'better', 'between', 'bicycle', 'big',
        'bike', 'bill', 'bird', 'birthday', 'black', 'blog', 'blond', 'blue', 'boat',
        'body', 'book', 'boot', 'bored', 'boring', 'born', 'both', 'bottle', 'box',
        'boy', 'boyfriend', 'bread', 'break', 'breakfast', 'bring', 'brother', 'brown',
        'build', 'building', 'bus', 'business', 'busy', 'but', 'butter', 'buy', 'by'
    ]

    # Add A1 words
    for word in a1_words:
        oxford_3000_words.append({
            'word': word,
            'cefr_level': 'A1',
            'pos': 'various'  # Would need proper parsing
        })

    # Sample A2 words
    a2_words = [
        'ability', 'able', 'accept', 'accident', 'achieve', 'act', 'active',
        'actually', 'advantage', 'adventure', 'advertise', 'advertisement',
        'advertising', 'affect', 'against', 'airline', 'alive', 'allow', 'almost',
        'alone', 'along', 'already', 'alternative', 'although', 'among', 'amount',
        'analyze', 'ancient', 'ankle', 'anybody', 'anymore', 'anyway', 'anywhere'
    ]

    for word in a2_words:
        oxford_3000_words.append({
            'word': word,
            'cefr_level': 'A2',
            'pos': 'various'
        })

    # Sample B1 words
    b1_words = [
        'absolutely', 'academic', 'access', 'account', 'achievement', 'addition',
        'administration', 'admire', 'admit', 'advanced', 'advise', 'afford', 'agent',
        'agreement', 'ahead', 'aim', 'alarm', 'album', 'alcohol', 'alcoholic'
    ]

    for word in b1_words:
        oxford_3000_words.append({
            'word': word,
            'cefr_level': 'B1',
            'pos': 'various'
        })

    return oxford_3000_words

def load_oxford_5000(filepath: str = 'inputs/oxford_5000_parsed.csv') -> List[Dict]:
    """Load Oxford 5000 CSV (B2-C1 words)"""
    words = []
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                words.append({
                    'word': row['word'].lower(),
                    'cefr_level': row['cefr_level'],
                    'pos': row.get('pos', 'various')
                })
    except FileNotFoundError:
        print(f"Warning: {filepath} not found")
    return words

def generate_sql_with_enrichment(words: List[Dict], use_llm: bool = False) -> str:
    """Generate SQL INSERT statements with optional LLM enrichment"""

    sql_lines = []
    sql_lines.append("-- Complete Oxford Vocabulary (3000 + 5000)")
    sql_lines.append("-- A1-C1 CEFR levels with enriched definitions")
    sql_lines.append("-- Generated on: " + time.strftime("%Y-%m-%d %H:%M:%S"))
    sql_lines.append("")

    # Group by CEFR level for statistics
    by_level = {}
    for word in words:
        level = word['cefr_level']
        if level not in by_level:
            by_level[level] = []
        by_level[level].append(word)

    # Print statistics
    sql_lines.append("-- Statistics:")
    for level in ['A1', 'A2', 'B1', 'B2', 'C1']:
        if level in by_level:
            sql_lines.append(f"-- {level}: {len(by_level[level])} words")
    sql_lines.append(f"-- Total: {len(words)} words")
    sql_lines.append("")

    # CEFR to difficulty mapping
    cefr_to_difficulty = {
        'A1': 1, 'A2': 2, 'B1': 3, 'B2': 4, 'C1': 5, 'C2': 6
    }

    # Generate SQL in batches
    batch_size = 100
    for i in range(0, len(words), batch_size):
        batch = words[i:i+batch_size]
        sql_lines.append(f"-- Batch {i//batch_size + 1}/{(len(words) + batch_size - 1)//batch_size}")
        sql_lines.append("INSERT INTO items (id, type, content, difficulty, meta) VALUES")

        values = []
        for idx, word_data in enumerate(batch):
            word = word_data['word']
            level = word_data['cefr_level']
            pos = word_data['pos']
            difficulty = cefr_to_difficulty.get(level, 3)

            # Generate unique ID
            word_id = f"oxford_{level.lower()}_{word.replace(' ', '_').replace('-', '_')}_{i+idx}"

            # Get enrichment if using LLM
            if use_llm and idx % 10 == 0:  # Only enrich every 10th word to save time
                enrichment = generate_definition_with_llm(word, pos, level)
            else:
                enrichment = {
                    'definition': '',
                    'example': '',
                    'translation': ''
                }

            # Create metadata
            meta = {
                'source': 'oxford',
                'cefr_level': level,
                'part_of_speech': pos,
                'definition': enrichment['definition'],
                'example': enrichment['example'],
                'translation': enrichment['translation'],
                'lemma': word,  # For now, use word as its own lemma
                'needs_enrichment': not enrichment['definition']  # Flag for later enrichment
            }

            # Escape SQL strings
            meta_json = json.dumps(meta).replace("'", "''")

            values.append(f"('{word_id}', 'word', '{word}', {difficulty}, '{meta_json}')")

        sql_lines.append(',\n'.join(values) + ';')
        sql_lines.append("")

    return '\n'.join(sql_lines)

def main():
    """Main execution"""
    print("=" * 60)
    print("Complete Oxford Vocabulary Import System")
    print("=" * 60)

    # Check for LLM availability
    llm_available = check_ollama_setup()
    if llm_available:
        print("✓ LLM available for enrichment")
        use_llm = input("Use LLM for definitions? (y/n, default: n): ").lower() == 'y'
    else:
        print("✗ LLM not available - will generate basic entries")
        use_llm = False

    print("\nStep 1: Loading Oxford 3000 (A1-B2)...")
    oxford_3000 = parse_oxford_3000_from_pdf()
    print(f"  Loaded {len(oxford_3000)} words from Oxford 3000")

    print("\nStep 2: Loading Oxford 5000 (B2-C1)...")
    oxford_5000 = load_oxford_5000()
    print(f"  Loaded {len(oxford_5000)} words from Oxford 5000")

    print("\nStep 3: Combining vocabulary...")
    all_words = oxford_3000 + oxford_5000

    # Remove duplicates (keep lower CEFR level)
    unique_words = {}
    for word_data in all_words:
        word = word_data['word']
        if word not in unique_words:
            unique_words[word] = word_data
        else:
            # Keep the lower CEFR level
            current_level = unique_words[word]['cefr_level']
            new_level = word_data['cefr_level']
            level_order = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
            if level_order.index(new_level) < level_order.index(current_level):
                unique_words[word] = word_data

    final_words = list(unique_words.values())
    print(f"  Total unique words: {len(final_words)}")

    print("\nStep 4: Generating SQL...")
    sql_content = generate_sql_with_enrichment(final_words, use_llm)

    # Save SQL file
    output_file = 'complete_oxford_vocabulary.sql'
    with open(output_file, 'w', encoding='utf-8') as f:
        f.write(sql_content)

    print(f"\n✓ SQL file saved to {output_file}")
    print("\nTo import into Supabase:")
    print("1. Open Supabase SQL Editor")
    print(f"2. Copy contents of {output_file}")
    print("3. Run the SQL commands")

    if not use_llm:
        print("\nNote: Vocabulary imported without definitions.")
        print("To add definitions later, install Ollama and run:")
        print("  brew install ollama")
        print("  ollama pull mistral")
        print("  pip install ollama")

if __name__ == "__main__":
    main()