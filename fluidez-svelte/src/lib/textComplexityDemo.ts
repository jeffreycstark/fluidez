/**
 * Text Complexity Engine Demo
 * Demonstrates the functionality of the CEFR-aligned text analysis system
 */

import { TextComplexityEngine, analyzeTextComplexity, type TextComplexity } from './textComplexityEngine';

export function runTextComplexityDemo(): void {
  console.log('🎯 Text Complexity Analysis Engine Demo\n');

  const engine = new TextComplexityEngine();

  // Sample texts of varying complexity levels
  const sampleTexts = [
    {
      label: 'Simple Text (Expected A1-A2)',
      text: "Hello, my name is John. I am twenty years old. I live in London with my family. I like pizza and ice cream."
    },
    {
      label: 'Intermediate Text (Expected B1-B2)',
      text: "Environmental protection has become increasingly important in recent years. Many countries are implementing new policies to reduce pollution and protect natural resources. Although these measures require significant investment, they are essential for future generations."
    },
    {
      label: 'Advanced Text (Expected C1-C2)',
      text: "Contemporary discourse surrounding artificial intelligence encompasses a multifaceted analysis of technological capabilities, ethical implications, and societal ramifications. The paradigmatic shift toward automated decision-making systems necessitates comprehensive frameworks for governance and accountability."
    }
  ];

  console.log('📊 ANALYSIS RESULTS:\n');

  sampleTexts.forEach((sample, index) => {
    console.log(`${index + 1}. ${sample.label}`);
    console.log(`Text: "${sample.text}"\n`);

    const result = engine.analyzeComplexity(sample.text);

    console.log(`🎯 CEFR Level: ${result.overall_level} (Confidence: ${(result.confidence * 100).toFixed(1)}%)`);
    console.log(`📈 Complexity Score: ${result.complexity_score.toFixed(3)}`);
    console.log(`📊 Dimensions:`);
    console.log(`   • Lexical: ${result.dimensions.lexical.toFixed(3)}`);
    console.log(`   • Syntactic: ${result.dimensions.syntactic.toFixed(3)}`);
    console.log(`   • Semantic: ${result.dimensions.semantic.toFixed(3)}`);
    console.log(`   • Discourse: ${result.dimensions.discourse.toFixed(3)}`);

    console.log(`🔍 Key Metrics:`);
    console.log(`   • Vocabulary Difficulty: ${result.metrics.vocabulary_difficulty.toFixed(3)}`);
    console.log(`   • Academic Word Ratio: ${(result.metrics.academic_word_ratio * 100).toFixed(1)}%`);
    console.log(`   • Avg Sentence Length: ${result.metrics.average_sentence_length.toFixed(1)} words`);
    console.log(`   • Syntactic Complexity: ${result.metrics.syntactic_complexity_index.toFixed(3)}`);

    if (result.recommendations && result.recommendations.length > 0) {
      console.log(`💡 Recommendations:`);
      result.recommendations.forEach((rec, i) => {
        console.log(`   ${i + 1}. ${rec}`);
      });
    }

    console.log('\n' + '─'.repeat(80) + '\n');
  });

  // Demonstrate adaptive recommendations
  console.log('🎯 ADAPTIVE RECOMMENDATIONS DEMO:\n');

  const complexText = "The paradigmatic conceptualization of epistemological frameworks necessitates comprehensive analytical methodologies.";
  const suggestions = engine.suggestModifications(complexText, 'B1');

  console.log('Original text:', complexText);
  console.log('Target level: B1');
  console.log('Suggestions:');
  suggestions.forEach((suggestion, i) => {
    console.log(`   ${i + 1}. ${suggestion}`);
  });

  console.log('\n' + '─'.repeat(80) + '\n');

  // Performance demonstration
  console.log('⚡ PERFORMANCE DEMO:\n');

  const perfTexts = Array(10).fill(null).map((_, i) =>
    `Performance test sentence number ${i} with various complexity levels and different vocabulary items.`
  );

  const startTime = performance.now();
  const batchResults = engine.analyzeBatch(perfTexts);
  const endTime = performance.now();

  console.log(`Analyzed ${perfTexts.length} texts in ${(endTime - startTime).toFixed(1)}ms`);
  console.log(`Average time per text: ${((endTime - startTime) / perfTexts.length).toFixed(1)}ms`);

  const stats = engine.getPerformanceStats();
  console.log(`Cache entries: ${stats.cacheSize}`);
  console.log(`Analysis count: ${stats.analysisCount}`);

  console.log('\n✅ Demo completed successfully!\n');
}

/**
 * Integration example for reading assessment system
 */
export function demonstrateReadingAssessmentIntegration(): void {
  console.log('📚 READING ASSESSMENT INTEGRATION DEMO\n');

  const engine = new TextComplexityEngine();

  // Simulate reading passages for different CEFR levels
  const readingPassages = [
    {
      title: 'Daily Life Story',
      text: `Yesterday was a beautiful day. I woke up early and had breakfast with my family. My mother made pancakes with honey. They were delicious! After breakfast, I went to the park with my dog. We played for one hour. Many children were playing there too.`,
      targetLevel: 'A2' as const
    },
    {
      title: 'Environmental Article',
      text: `Climate change represents one of the most significant challenges facing humanity today. Rising global temperatures have led to more frequent extreme weather events, including devastating hurricanes, prolonged droughts, and unprecedented flooding. Scientists emphasize that immediate action is required to reduce greenhouse gas emissions and transition to sustainable energy sources.`,
      targetLevel: 'B2' as const
    },
    {
      title: 'Academic Research Summary',
      text: `The interdisciplinary investigation of cognitive-behavioral patterns in multilingual contexts reveals complex neuroplastic adaptations that facilitate enhanced executive function and metalinguistic awareness. These findings suggest that bilingual individuals demonstrate superior performance in tasks requiring cognitive flexibility and inhibitory control, indicating that language diversity confers substantial cognitive advantages.`,
      targetLevel: 'C2' as const
    }
  ];

  console.log('📊 READING PASSAGE ANALYSIS:\n');

  readingPassages.forEach((passage, index) => {
    console.log(`${index + 1}. "${passage.title}" (Target: ${passage.targetLevel})`);

    const analysis = engine.analyzeComplexity(passage.text);

    // Check if analysis matches target
    const isAppropriate = checkLevelAppropriate(analysis.overall_level, passage.targetLevel);
    const statusIcon = isAppropriate ? '✅' : '⚠️';

    console.log(`${statusIcon} Analyzed Level: ${analysis.overall_level} | Target: ${passage.targetLevel}`);
    console.log(`   Complexity Score: ${analysis.complexity_score.toFixed(3)}`);
    console.log(`   Reading Difficulty: ${getLevelDescription(analysis.overall_level)}`);

    if (!isAppropriate) {
      const suggestions = engine.suggestModifications(passage.text, passage.targetLevel);
      console.log(`   📝 Suggested Modifications:`);
      suggestions.slice(0, 2).forEach((suggestion, i) => {
        console.log(`      ${i + 1}. ${suggestion}`);
      });
    }

    console.log('');
  });

  console.log('✅ Reading assessment integration demo completed!\n');
}

function checkLevelAppropriate(analyzed: string, target: string): boolean {
  const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const analyzedIndex = levels.indexOf(analyzed);
  const targetIndex = levels.indexOf(target);

  // Allow ±1 level tolerance
  return Math.abs(analyzedIndex - targetIndex) <= 1;
}

function getLevelDescription(level: string): string {
  const descriptions = {
    A1: 'Beginner - Basic familiar expressions',
    A2: 'Elementary - Immediate needs and familiar matters',
    B1: 'Intermediate - Main points on familiar topics',
    B2: 'Upper Intermediate - Complex texts, abstract topics',
    C1: 'Advanced - Demanding texts with implicit meaning',
    C2: 'Proficient - Virtually all academic and literary texts'
  };
  return descriptions[level as keyof typeof descriptions] || 'Unknown level';
}

/**
 * Batch processing example for content curation
 */
export function demonstrateBatchProcessing(): void {
  console.log('🔄 BATCH PROCESSING DEMO\n');

  const engine = new TextComplexityEngine();

  // Simulate a content library with mixed difficulty levels
  const contentLibrary = [
    "The cat sat on the mat.",
    "Global warming is affecting weather patterns worldwide.",
    "The intricate machinations of bureaucratic procedures often obfuscate straightforward administrative tasks.",
    "I went to the store and bought some bread.",
    "Quantum mechanics represents a fundamental shift in our understanding of physical reality.",
    "She likes to read books in the evening.",
    "The epistemological foundations of postmodern philosophy challenge traditional notions of objective truth.",
    "It's raining outside today.",
    "Socioeconomic disparities significantly impact educational outcomes and future opportunities.",
    "The dog runs in the park every morning."
  ];

  console.log(`📚 Analyzing ${contentLibrary.length} texts...\n`);

  const startTime = performance.now();
  const results = engine.analyzeBatch(contentLibrary);
  const processingTime = performance.now() - startTime;

  // Group by CEFR level
  const levelGroups: Record<string, { text: string; score: number }[]> = {};

  results.forEach((result, index) => {
    const level = result.overall_level;
    if (!levelGroups[level]) {
      levelGroups[level] = [];
    }
    levelGroups[level].push({
      text: contentLibrary[index],
      score: result.complexity_score
    });
  });

  console.log('📊 CONTENT DISTRIBUTION BY CEFR LEVEL:\n');

  Object.entries(levelGroups)
    .sort(([a], [b]) => {
      const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
      return levels.indexOf(a) - levels.indexOf(b);
    })
    .forEach(([level, texts]) => {
      console.log(`${level} (${texts.length} texts):`);
      texts.forEach(({ text, score }) => {
        const preview = text.length > 50 ? text.substring(0, 47) + '...' : text;
        console.log(`   • "${preview}" (${score.toFixed(3)})`);
      });
      console.log('');
    });

  console.log(`⚡ Performance: ${processingTime.toFixed(1)}ms total, ${(processingTime / contentLibrary.length).toFixed(1)}ms per text\n`);
  console.log('✅ Batch processing demo completed!\n');
}

// Run all demos
export function runAllDemos(): void {
  runTextComplexityDemo();
  demonstrateReadingAssessmentIntegration();
  demonstrateBatchProcessing();
}