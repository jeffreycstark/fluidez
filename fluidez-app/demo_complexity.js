/**
 * Simple demo script to showcase the Text Complexity Engine
 * Run with: node demo_complexity.js
 */

import { TextComplexityEngine } from './src/lib/textComplexityEngine.js';

console.log('🎯 Text Complexity Engine Demo\n');

const engine = new TextComplexityEngine();

const samples = [
  {
    label: 'A1 Level - Beginner',
    text: "Hello! My name is Anna. I am from Italy. I like pizza and ice cream. Today is sunny."
  },
  {
    label: 'B1 Level - Intermediate',
    text: "Climate change is a serious global problem. Many countries are working together to reduce pollution and protect the environment for future generations."
  },
  {
    label: 'C1 Level - Advanced',
    text: "The paradigmatic shift in contemporary educational methodologies necessitates a comprehensive reevaluation of pedagogical approaches to accommodate diverse learning modalities."
  }
];

console.log('📊 COMPLEXITY ANALYSIS RESULTS:\n');

samples.forEach((sample, i) => {
  console.log(`${i + 1}. ${sample.label}`);
  console.log(`   Text: "${sample.text}"`);

  try {
    const result = engine.analyzeComplexity(sample.text);

    console.log(`   🎯 CEFR Level: ${result.overall_level}`);
    console.log(`   📈 Complexity: ${result.complexity_score.toFixed(3)}`);
    console.log(`   🔍 Dimensions: Lexical=${result.dimensions.lexical.toFixed(2)}, Syntactic=${result.dimensions.syntactic.toFixed(2)}`);
    console.log('');
  } catch (error) {
    console.log(`   ❌ Error: ${error.message}`);
    console.log('');
  }
});

console.log('✅ Demo completed successfully!');