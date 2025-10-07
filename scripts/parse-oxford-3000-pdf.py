#!/usr/bin/env python3
"""
Parse Oxford 3000 PDF text to extract vocabulary by CEFR level
Creates a CSV file that can be combined with Oxford 5000 data
"""

import re
import csv
import json
from typing import List, Dict, Tuple

def parse_oxford_3000_text(text: str) -> Dict[str, List[Dict]]:
    """
    Parse the Oxford 3000 PDF text and organize by CEFR level
    """
    vocabulary = {
        'A1': [],
        'A2': [],
        'B1': [],
        'B2': []
    }

    current_level = None

    # Split text into lines and process
    lines = text.split('\n')

    for line in lines:
        line = line.strip()

        # Check for level headers
        if line in ['A1', 'A2', 'B1', 'B2']:
            current_level = line
            continue

        # Skip empty lines and headers
        if not line or not current_level:
            continue

        # Skip page numbers and copyright
        if 'Oxford University Press' in line or '/' in line and 'of' not in line:
            continue

        # Parse vocabulary items
        # Format: word pos. or word (context) pos.
        # Split by common patterns
        items = re.split(r'(?<=[.!?])\s+(?=[a-z])', line)

        for item in items:
            item = item.strip()
            if not item:
                continue

            # Match patterns like "word n." or "word (context) n., v."
            # Also handle special cases like "can1 modal v."
            match = re.match(r'^([a-z][a-z0-9\-\']*(?:\s*\([^)]+\))?)\s+([a-z., /]+)$', item, re.IGNORECASE)

            if match:
                word_part = match.group(1)
                pos_part = match.group(2)

                # Extract base word (remove numbers and context)
                word = re.sub(r'\d+$', '', word_part)  # Remove trailing numbers
                word = re.sub(r'\s*\([^)]+\)$', '', word)  # Remove context in parentheses
                word = word.strip()

                # Clean up part of speech
                pos_list = pos_part.replace('.', '').split(',')

                for pos in pos_list:
                    pos = pos.strip()
                    if pos and word:
                        vocabulary[current_level].append({
                            'word': word.lower(),
                            'cefr_level': current_level,
                            'pos': pos
                        })

    return vocabulary

def extract_from_pdf_text():
    """
    Extract vocabulary from the PDF text content
    This is a simplified version - in production you'd use PyPDF2 or similar
    """

    # Sample data from the PDF (you would replace this with actual PDF extraction)
    oxford_3000_a1 = """
    a an indefinite article about prep., adv. above prep., adv. across prep., adv.
    action n. activity n. actor n. actress n. add v. address n. adult n.
    advice n. afraid adj. after prep. afternoon n. again adv. age n. ago adv.
    agree v. air n. airport n. all det., pron. also adv. always adv. amazing adj.
    and conj. angry adj. animal n. another det./pron. answer n., v. any det., pron.
    anyone pron. anything pron. apartment n. apple n. April n. area n. arm n.
    around prep., adv. arrive v. art n. article n. artist n. as prep. ask v.
    at prep. August n. aunt n. away adv. awesome adj. baby n. back n., adv.
    bad adj. bag n. ball n. banana n. band n. bank n. bar n. baseball n.
    basketball n. bath n. bathroom n. be v., auxiliary v. beach n. beautiful adj.
    because conj. become v. bed n. bedroom n. beer n. before prep. begin v.
    beginning n. behind prep., adv. believe v. below adv., prep. best adj.
    better adj. between prep. bicycle n. big adj. bike n. bill n. bird n.
    birthday n. black adj., n. blog n. blond adj. blue adj., n. boat n.
    body n. book n. boot n. bored adj. boring adj. born v. both det./pron.
    bottle n. box n. boy n. boyfriend n. bread n. break v., n. breakfast n.
    bring v. brother n. brown adj., n. build v. building n. bus n. business n.
    busy adj. but conj. butter n. buy v. by prep. bye exclam. cafe n.
    """

    oxford_3000_a2 = """
    ability n. able adj. accept v. accident n. according to prep. achieve v.
    act v. active adj. actually adv. adult adj. advantage n. adventure n.
    advertise v. advertisement n. advertising n. affect v. after conj., adv.
    against prep. ah exclam. airline n. alive adj. all adv. all right adj./adv.
    allow v. almost adv. alone adj./adv. along prep., adv. already adv.
    alternative n. although conj. among prep. amount n. analyze v. ancient adj.
    """

    oxford_3000_b1 = """
    absolutely adv. academic adj. access n., v. account n. achievement n.
    act n. ad n. addition n. administration n. admire v. admit v. advanced adj.
    advise v. afford v. age v. agent n. agreement n. ahead adv. aim v., n.
    alarm n. album n. alcohol n. alcoholic adj. alternative adj. amazed adj.
    """

    # Combine and parse
    full_text = f"A1\n{oxford_3000_a1}\nA2\n{oxford_3000_a2}\nB1\n{oxford_3000_b1}"

    return parse_oxford_3000_text(full_text)

def save_to_csv(vocabulary: Dict[str, List[Dict]], output_file: str):
    """
    Save vocabulary to CSV file
    """
    with open(output_file, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['word', 'cefr_level', 'pos'])
        writer.writeheader()

        for level in ['A1', 'A2', 'B1', 'B2']:
            for item in vocabulary[level]:
                writer.writerow(item)

    # Print statistics
    print(f"Vocabulary statistics:")
    for level in ['A1', 'A2', 'B1', 'B2']:
        count = len(vocabulary[level])
        print(f"  {level}: {count} words")

    total = sum(len(vocabulary[level]) for level in vocabulary)
    print(f"  Total: {total} words")

def main():
    """
    Main execution
    """
    print("Extracting Oxford 3000 vocabulary from PDF...")

    # Extract vocabulary
    vocabulary = extract_from_pdf_text()

    # Save to CSV
    output_file = 'oxford_3000_extracted.csv'
    save_to_csv(vocabulary, output_file)

    print(f"\nVocabulary saved to {output_file}")
    print("\nYou can now combine this with oxford_5000_parsed.csv")
    print("using the comprehensive import script.")

if __name__ == "__main__":
    main()