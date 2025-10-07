<script lang="ts">
	import type { Question } from '../machines/adaptiveReadingMachine';

	interface Props {
		question: Question;
		questionNumber: number;
		totalQuestions: number;
		onAnswer: (answer: string | number, confidence: number, responseTime: number) => void;
		onSkip: () => void;
	}

	let { question, questionNumber, totalQuestions, onAnswer, onSkip }: Props = $props();

	let selectedAnswer = $state<string | number | null>(null);
	let confidence = $state(50); // 0-100
	let startTime = Date.now();

	function handleSubmit() {
		if (selectedAnswer === null) return;

		const responseTime = Date.now() - startTime;
		const confidenceNormalized = confidence / 100; // Convert to 0-1

		onAnswer(selectedAnswer, confidenceNormalized, responseTime);
	}

	function selectOption(option: string, index: number) {
		selectedAnswer = question.type === 'multiple_choice' ? index : option;
	}

	// Get question type display name
	function getQuestionTypeLabel(type: Question['type']): string {
		const labels: Record<Question['type'], string> = {
			multiple_choice: 'Multiple Choice',
			cloze: 'Fill in the Blank',
			inference: 'Inference',
			vocabulary_context: 'Vocabulary',
			main_idea: 'Main Idea',
			detail: 'Detail Question'
		};
		return labels[type] || type;
	}

	// Get cognitive load color
	function getCognitiveLoadColor(load: string): string {
		switch (load) {
			case 'low': return '#4CAF50';
			case 'medium': return '#FF9800';
			case 'high': return '#F44336';
			default: return '#999';
		}
	}
</script>

<div class="question-card">
	<div class="question-header">
		<div class="progress-info">
			<span class="question-number">Question {questionNumber} of {totalQuestions}</span>
			<div class="progress-bar">
				<div class="progress-fill" style="width: {(questionNumber / totalQuestions) * 100}%"></div>
			</div>
		</div>
		<div class="question-meta">
			<span class="question-type">{getQuestionTypeLabel(question.type)}</span>
			<span
				class="cognitive-load"
				style="background-color: {getCognitiveLoadColor(question.cognitive_load)}20; color: {getCognitiveLoadColor(question.cognitive_load)}"
			>
				{question.cognitive_load} difficulty
			</span>
		</div>
	</div>

	<div class="question-content">
		<h3 class="question-text">{question.question_text}</h3>

		{#if question.type === 'multiple_choice' && question.options}
			<div class="options-grid">
				{#each question.options as option, index}
					<button
						class="option-btn"
						class:selected={selectedAnswer === index}
						onclick={() => selectOption(option, index)}
					>
						<span class="option-letter">{String.fromCharCode(65 + index)}</span>
						<span class="option-text">{option}</span>
					</button>
				{/each}
			</div>
		{:else}
			<div class="text-input-container">
				<input
					type="text"
					class="text-answer"
					placeholder="Type your answer here..."
					oninput={(e) => selectedAnswer = (e.target as HTMLInputElement).value}
				/>
			</div>
		{/if}
	</div>

	<div class="confidence-section">
		<label class="confidence-label" for="confidence-slider">
			<span>How confident are you?</span>
			<span class="confidence-value">{confidence}%</span>
		</label>
		<input
			id="confidence-slider"
			type="range"
			min="0"
			max="100"
			bind:value={confidence}
			class="confidence-slider"
		/>
		<div class="confidence-scale">
			<span>Not Sure</span>
			<span>Very Confident</span>
		</div>
	</div>

	<div class="action-buttons">
		<button class="btn-skip" onclick={onSkip}>
			Skip Question
		</button>
		<button
			class="btn-submit"
			disabled={selectedAnswer === null}
			onclick={handleSubmit}
		>
			Submit Answer →
		</button>
	</div>
</div>

<style>
	.question-card {
		background: white;
		border-radius: 20px;
		padding: 2.5rem;
		box-shadow: 0 10px 30px rgba(0,0,0,0.08);
		max-width: 800px;
		margin: 0 auto;
	}

	.question-header {
		margin-bottom: 2rem;
	}

	.progress-info {
		margin-bottom: 1rem;
	}

	.question-number {
		font-size: 0.9rem;
		color: #666;
		font-weight: 600;
	}

	.progress-bar {
		height: 6px;
		background: #e0e0e0;
		border-radius: 3px;
		margin-top: 0.5rem;
		overflow: hidden;
	}

	.progress-fill {
		height: 100%;
		background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
		transition: width 0.3s ease;
	}

	.question-meta {
		display: flex;
		gap: 1rem;
		margin-top: 1rem;
	}

	.question-type, .cognitive-load {
		padding: 0.35rem 0.85rem;
		border-radius: 16px;
		font-size: 0.8rem;
		font-weight: 600;
	}

	.question-type {
		background: #E3F2FD;
		color: #1976D2;
	}

	.cognitive-load {
		text-transform: capitalize;
	}

	.question-content {
		margin-bottom: 2rem;
	}

	.question-text {
		font-size: 1.4rem;
		color: #1a1a1a;
		line-height: 1.6;
		margin-bottom: 1.5rem;
		font-weight: 600;
	}

	.options-grid {
		display: grid;
		gap: 1rem;
	}

	.option-btn {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 1.25rem 1.5rem;
		background: #f8f9fa;
		border: 2px solid #e0e0e0;
		border-radius: 12px;
		cursor: pointer;
		transition: all 0.2s ease;
		text-align: left;
		width: 100%;
	}

	.option-btn:hover {
		border-color: #667eea;
		background: #f5f7ff;
		transform: translateX(4px);
	}

	.option-btn.selected {
		border-color: #667eea;
		background: linear-gradient(135deg, #667eea15 0%, #764ba215 100%);
		box-shadow: 0 4px 12px rgba(102, 126, 234, 0.2);
	}

	.option-letter {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		background: white;
		border: 2px solid #667eea;
		border-radius: 50%;
		font-weight: 700;
		color: #667eea;
		flex-shrink: 0;
	}

	.option-btn.selected .option-letter {
		background: #667eea;
		color: white;
	}

	.option-text {
		flex: 1;
		font-size: 1.05rem;
		color: #2c3e50;
	}

	.text-input-container {
		margin: 1.5rem 0;
	}

	.text-answer {
		width: 100%;
		padding: 1rem 1.5rem;
		font-size: 1.1rem;
		border: 2px solid #e0e0e0;
		border-radius: 12px;
		transition: border-color 0.2s ease;
	}

	.text-answer:focus {
		outline: none;
		border-color: #667eea;
		box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
	}

	.confidence-section {
		background: #f8f9fa;
		padding: 1.5rem;
		border-radius: 12px;
		margin-bottom: 2rem;
	}

	.confidence-label {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 1rem;
		font-size: 0.95rem;
		font-weight: 600;
		color: #2c3e50;
	}

	.confidence-value {
		color: #667eea;
		font-size: 1.1rem;
	}

	.confidence-slider {
		width: 100%;
		height: 8px;
		border-radius: 4px;
		outline: none;
		-webkit-appearance: none;
		appearance: none;
		background: linear-gradient(90deg, #FF9800 0%, #4CAF50 100%);
	}

	.confidence-slider::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: white;
		border: 3px solid #667eea;
		cursor: pointer;
		box-shadow: 0 2px 8px rgba(0,0,0,0.2);
	}

	.confidence-slider::-moz-range-thumb {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: white;
		border: 3px solid #667eea;
		cursor: pointer;
		box-shadow: 0 2px 8px rgba(0,0,0,0.2);
	}

	.confidence-scale {
		display: flex;
		justify-content: space-between;
		margin-top: 0.5rem;
		font-size: 0.8rem;
		color: #999;
	}

	.action-buttons {
		display: flex;
		gap: 1rem;
		justify-content: flex-end;
	}

	.btn-skip {
		padding: 0.875rem 1.75rem;
		background: white;
		border: 2px solid #e0e0e0;
		border-radius: 10px;
		font-size: 1rem;
		font-weight: 600;
		color: #666;
		cursor: pointer;
		transition: all 0.2s ease;
	}

	.btn-skip:hover {
		border-color: #999;
		color: #333;
	}

	.btn-submit {
		padding: 0.875rem 2.5rem;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		border: none;
		border-radius: 10px;
		font-size: 1rem;
		font-weight: 600;
		color: white;
		cursor: pointer;
		transition: all 0.3s ease;
		box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
	}

	.btn-submit:hover:not(:disabled) {
		transform: translateY(-2px);
		box-shadow: 0 6px 20px rgba(102, 126, 234, 0.5);
	}

	.btn-submit:disabled {
		opacity: 0.5;
		cursor: not-allowed;
		transform: none;
	}
</style>
