<script lang="ts">
	import { onMount } from 'svelte';
	import { useMachine } from '@xstate/svelte';
	import { goto } from '$app/navigation';
	import { adaptiveReadingMachine } from '../../machines/adaptiveReadingMachine';
	import ReadingPassage from '../../components/ReadingPassage.svelte';
	import QuestionCard from '../../components/QuestionCard.svelte';
	import type { ReadingMetrics, Question } from '../../machines/adaptiveReadingMachine';

	const { snapshot, send } = useMachine(adaptiveReadingMachine);

	let learnerId = $state(`learner_${Date.now()}`);

	// Reactive derived state
	const currentState = $derived($snapshot.value as string);
	const context = $derived($snapshot.context);
	const currentPassage = $derived(context.current_passage);
	const currentQuestion = $derived<Question | null>(
		context.comprehension_questions[context.current_question_index] || null
	);

	function startAssessment() {
		send({ type: 'START_ASSESSMENT', learner_id: learnerId, target_level: 'B1' });
	}

	function handleFinishReading(metrics: ReadingMetrics) {
		const totalTime = metrics.time_spent_reading;
		send({ type: 'FINISH_READING', total_time: totalTime, metrics });
	}

	function handleAnswer(answer: string | number, confidence: number, responseTime: number) {
		if (!currentQuestion) return;

		send({
			type: 'ANSWER_SUBMITTED',
			question_id: currentQuestion.id,
			answer,
			confidence,
			response_time: responseTime
		});
	}

	function handleSkip() {
		send({ type: 'SKIP_QUESTION' });
	}

	function continueAssessment() {
		send({ type: 'CONTINUE_ASSESSMENT' });
	}

	function endSession() {
		send({ type: 'END_SESSION' });
		goto('/');
	}

	// Calculate performance stats for display
	const performanceStats = $derived({
		accuracy: context.session_performance.accuracy_rate * 100,
		questionsAnswered: context.session_performance.questions_attempted,
		avgResponseTime: Math.round(context.session_performance.average_response_time / 1000),
		currentDifficulty: Math.round(context.current_difficulty * 100)
	});

	// Get difficulty label
	function getDifficultyLabel(score: number): string {
		if (score < 30) return 'Beginner';
		if (score < 50) return 'Elementary';
		if (score < 70) return 'Intermediate';
		if (score < 85) return 'Advanced';
		return 'Proficient';
	}

	// Get accuracy color
	function getAccuracyColor(accuracy: number): string {
		if (accuracy >= 80) return '#4CAF50';
		if (accuracy >= 60) return '#FF9800';
		return '#F44336';
	}
</script>

<div class="container">
	<div class="header">
		<h1>📖 Adaptive Reading Comprehension</h1>
		<div class="state-badge">{currentState}</div>
	</div>

	<div class="content">
		{#if currentState === 'idle'}
			<div class="welcome-screen">
				<div class="welcome-content">
					<h2>Welcome to Adaptive Reading</h2>
					<p class="intro-text">
						Our intelligent system adapts to your reading level in real-time, providing
						passages and questions that match your comprehension ability.
					</p>

					<div class="features">
						<div class="feature-card">
							<div class="feature-icon">🎯</div>
							<h3>Personalized Difficulty</h3>
							<p>Questions adapt based on your performance</p>
						</div>
						<div class="feature-card">
							<div class="feature-icon">📊</div>
							<h3>Track Progress</h3>
							<p>See your reading metrics and improvement</p>
						</div>
						<div class="feature-card">
							<div class="feature-icon">🧠</div>
							<h3>CEFR Aligned</h3>
							<p>Content aligned with international standards</p>
						</div>
					</div>

					<button class="btn-start" onclick={startAssessment}>
						Begin Reading Assessment
					</button>
				</div>
			</div>

		{:else if currentState === 'initializing' || currentState === 'selectingPassage'}
			<div class="loading-screen">
				<div class="spinner"></div>
				<h2>Preparing Your Reading Passage...</h2>
				<p>Selecting content at the right difficulty level for you</p>
			</div>

		{:else if currentState === 'readingPassage' && currentPassage}
			<ReadingPassage
				passage={currentPassage}
				onFinishReading={handleFinishReading}
			/>

		{:else if currentState === 'generatingQuestions'}
			<div class="loading-screen">
				<div class="spinner"></div>
				<h2>Generating Comprehension Questions...</h2>
				<p>Creating questions based on the passage</p>
			</div>

		{:else if currentState === 'comprehensionTest' && currentQuestion}
			<div class="question-section">
				<div class="performance-panel">
					<div class="stat">
						<span class="stat-label">Accuracy</span>
						<span class="stat-value" style="color: {getAccuracyColor(performanceStats.accuracy)}">
							{performanceStats.accuracy.toFixed(0)}%
						</span>
					</div>
					<div class="stat">
						<span class="stat-label">Difficulty</span>
						<span class="stat-value">{getDifficultyLabel(performanceStats.currentDifficulty)}</span>
					</div>
					<div class="stat">
						<span class="stat-label">Questions</span>
						<span class="stat-value">{performanceStats.questionsAnswered}</span>
					</div>
				</div>

				<QuestionCard
					question={currentQuestion}
					questionNumber={context.current_question_index + 1}
					totalQuestions={context.comprehension_questions.length}
					onAnswer={handleAnswer}
					onSkip={handleSkip}
				/>
			</div>

		{:else if currentState === 'evaluatingResponse' || currentState === 'nextQuestion' || currentState === 'adaptingDifficulty'}
			<div class="loading-screen">
				<div class="spinner small"></div>
				<h3>Evaluating your response...</h3>
			</div>

		{:else if currentState === 'assessmentComplete' || currentState === 'showingResults'}
			<div class="results-screen">
				<div class="results-header">
					<div class="trophy-icon">🏆</div>
					<h2>Assessment Complete!</h2>
					<p>Great work on completing the reading comprehension test</p>
				</div>

				<div class="results-grid">
					<div class="result-card">
						<div class="result-icon">📊</div>
						<div class="result-label">Final Accuracy</div>
						<div class="result-value" style="color: {getAccuracyColor(performanceStats.accuracy)}">
							{performanceStats.accuracy.toFixed(1)}%
						</div>
					</div>

					<div class="result-card">
						<div class="result-icon">⏱️</div>
						<div class="result-label">Avg Response Time</div>
						<div class="result-value">{performanceStats.avgResponseTime}s</div>
					</div>

					<div class="result-card">
						<div class="result-icon">🎯</div>
						<div class="result-label">Difficulty Level</div>
						<div class="result-value">{getDifficultyLabel(performanceStats.currentDifficulty)}</div>
					</div>

					<div class="result-card">
						<div class="result-icon">✅</div>
						<div class="result-label">Questions Answered</div>
						<div class="result-value">
							{context.session_performance.questions_correct}/{performanceStats.questionsAnswered}
						</div>
					</div>
				</div>

				{#if context.adaptation_history.length > 0}
					<div class="adaptation-summary">
						<h3>📈 Difficulty Adjustments</h3>
						<div class="adaptation-timeline">
							{#each context.adaptation_history as adaptation}
								<div class="adaptation-event">
									<div class="adaptation-arrow">
										{adaptation.to_level > adaptation.from_level ? '↗️' : '↘️'}
									</div>
									<div class="adaptation-details">
										<strong>{adaptation.trigger.replace('_', ' ')}</strong>
										<p>{adaptation.reason}</p>
									</div>
								</div>
							{/each}
						</div>
					</div>
				{/if}

				<div class="results-actions">
					<button class="btn-secondary" onclick={endSession}>
						Return Home
					</button>
					<button class="btn-primary" onclick={continueAssessment}>
						Continue Practice →
					</button>
				</div>
			</div>

		{:else if currentState === 'error'}
			<div class="error-screen">
				<div class="error-icon">⚠️</div>
				<h2>Something Went Wrong</h2>
				<p>{context.error_message || 'An unexpected error occurred'}</p>
				<button class="btn-retry" onclick={() => send({ type: 'RETRY' })}>
					Try Again
				</button>
			</div>

		{:else}
			<div class="loading-screen">
				<div class="spinner"></div>
				<p>Loading...</p>
			</div>
		{/if}
	</div>

	<!-- Debug Panel -->
	<details class="debug-panel">
		<summary>🐛 Debug Info</summary>
		<pre>{JSON.stringify({
			state: currentState,
			difficulty: context.current_difficulty,
			performance: performanceStats,
			questionIndex: context.current_question_index,
			totalQuestions: context.comprehension_questions.length
		}, null, 2)}</pre>
	</details>
</div>

<style>
	.container {
		max-width: 1200px;
		margin: 0 auto;
		padding: 2rem;
		min-height: 100vh;
	}

	.header {
		text-align: center;
		margin-bottom: 2rem;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 1rem;
	}

	.header h1 {
		margin: 0;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
	}

	.state-badge {
		padding: 0.5rem 1rem;
		background: #f0f0f0;
		border-radius: 20px;
		font-size: 0.85rem;
		font-family: monospace;
		color: #666;
	}

	.content {
		min-height: 500px;
	}

	.welcome-screen {
		text-align: center;
		padding: 3rem 2rem;
	}

	.welcome-content h2 {
		font-size: 2.5rem;
		margin-bottom: 1rem;
		color: #1a1a1a;
	}

	.intro-text {
		font-size: 1.2rem;
		color: #666;
		max-width: 600px;
		margin: 0 auto 3rem;
		line-height: 1.6;
	}

	.features {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
		gap: 2rem;
		margin-bottom: 3rem;
	}

	.feature-card {
		padding: 2rem;
		background: white;
		border-radius: 16px;
		box-shadow: 0 4px 12px rgba(0,0,0,0.08);
	}

	.feature-icon {
		font-size: 3rem;
		margin-bottom: 1rem;
	}

	.feature-card h3 {
		margin: 0 0 0.5rem 0;
		color: #1a1a1a;
	}

	.feature-card p {
		color: #666;
		margin: 0;
	}

	.btn-start {
		padding: 1.25rem 3rem;
		font-size: 1.25rem;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		color: white;
		border: none;
		border-radius: 12px;
		cursor: pointer;
		font-weight: 600;
		box-shadow: 0 8px 24px rgba(102, 126, 234, 0.4);
		transition: all 0.3s ease;
	}

	.btn-start:hover {
		transform: translateY(-2px);
		box-shadow: 0 12px 32px rgba(102, 126, 234, 0.5);
	}

	.loading-screen {
		text-align: center;
		padding: 4rem 2rem;
	}

	.spinner {
		width: 64px;
		height: 64px;
		border: 6px solid #f3f3f3;
		border-top: 6px solid #667eea;
		border-radius: 50%;
		animation: spin 1s linear infinite;
		margin: 0 auto 2rem;
	}

	.spinner.small {
		width: 32px;
		height: 32px;
		border-width: 4px;
	}

	@keyframes spin {
		0% { transform: rotate(0deg); }
		100% { transform: rotate(360deg); }
	}

	.loading-screen h2, .loading-screen h3 {
		color: #1a1a1a;
		margin-bottom: 0.5rem;
	}

	.loading-screen p {
		color: #666;
	}

	.question-section {
		max-width: 900px;
		margin: 0 auto;
	}

	.performance-panel {
		display: flex;
		justify-content: center;
		gap: 2rem;
		padding: 1.5rem;
		background: white;
		border-radius: 16px;
		box-shadow: 0 4px 12px rgba(0,0,0,0.06);
		margin-bottom: 2rem;
	}

	.stat {
		text-align: center;
	}

	.stat-label {
		display: block;
		font-size: 0.85rem;
		color: #999;
		text-transform: uppercase;
		letter-spacing: 0.5px;
		margin-bottom: 0.5rem;
	}

	.stat-value {
		display: block;
		font-size: 1.75rem;
		font-weight: 700;
		color: #1a1a1a;
	}

	.results-screen {
		max-width: 900px;
		margin: 0 auto;
		text-align: center;
	}

	.results-header {
		margin-bottom: 3rem;
	}

	.trophy-icon {
		font-size: 5rem;
		margin-bottom: 1rem;
	}

	.results-header h2 {
		font-size: 2.5rem;
		color: #1a1a1a;
		margin-bottom: 0.5rem;
	}

	.results-header p {
		font-size: 1.1rem;
		color: #666;
	}

	.results-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 1.5rem;
		margin-bottom: 3rem;
	}

	.result-card {
		background: white;
		padding: 2rem;
		border-radius: 16px;
		box-shadow: 0 4px 12px rgba(0,0,0,0.08);
	}

	.result-icon {
		font-size: 2.5rem;
		margin-bottom: 1rem;
	}

	.result-label {
		font-size: 0.9rem;
		color: #999;
		text-transform: uppercase;
		letter-spacing: 0.5px;
		margin-bottom: 0.75rem;
	}

	.result-value {
		font-size: 2rem;
		font-weight: 700;
		color: #1a1a1a;
	}

	.adaptation-summary {
		background: #f8f9fa;
		padding: 2rem;
		border-radius: 16px;
		margin-bottom: 2rem;
		text-align: left;
	}

	.adaptation-summary h3 {
		margin-top: 0;
		margin-bottom: 1.5rem;
	}

	.adaptation-timeline {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.adaptation-event {
		display: flex;
		gap: 1rem;
		align-items: flex-start;
	}

	.adaptation-arrow {
		font-size: 1.5rem;
	}

	.adaptation-details {
		flex: 1;
	}

	.adaptation-details strong {
		display: block;
		text-transform: capitalize;
		margin-bottom: 0.25rem;
	}

	.adaptation-details p {
		margin: 0;
		color: #666;
		font-size: 0.9rem;
	}

	.results-actions {
		display: flex;
		gap: 1rem;
		justify-content: center;
	}

	.btn-secondary, .btn-primary {
		padding: 1rem 2.5rem;
		font-size: 1.1rem;
		border-radius: 12px;
		font-weight: 600;
		cursor: pointer;
		transition: all 0.3s ease;
	}

	.btn-secondary {
		background: white;
		color: #667eea;
		border: 2px solid #667eea;
	}

	.btn-secondary:hover {
		background: #f5f7ff;
	}

	.btn-primary {
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		color: white;
		border: none;
		box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
	}

	.btn-primary:hover {
		transform: translateY(-2px);
		box-shadow: 0 6px 20px rgba(102, 126, 234, 0.5);
	}

	.error-screen {
		text-align: center;
		padding: 4rem 2rem;
	}

	.error-icon {
		font-size: 5rem;
		margin-bottom: 1rem;
	}

	.error-screen h2 {
		color: #F44336;
		margin-bottom: 1rem;
	}

	.btn-retry {
		padding: 1rem 2rem;
		font-size: 1.1rem;
		background: #667eea;
		color: white;
		border: none;
		border-radius: 12px;
		cursor: pointer;
		font-weight: 600;
		margin-top: 2rem;
	}

	.debug-panel {
		margin-top: 3rem;
		padding: 1rem;
		background: #f0f0f0;
		border-radius: 8px;
		font-size: 0.85rem;
	}

	.debug-panel summary {
		cursor: pointer;
		font-weight: 600;
		padding: 0.5rem;
	}

	.debug-panel pre {
		margin-top: 1rem;
		padding: 1rem;
		background: white;
		border-radius: 4px;
		overflow-x: auto;
		font-family: monospace;
		font-size: 0.8rem;
	}
</style>
