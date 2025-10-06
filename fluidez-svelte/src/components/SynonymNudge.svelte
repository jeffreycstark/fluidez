<script lang="ts">
	import { logEvent } from '../lib/supabase';

	interface Props {
		targetWord: string;
		suggestions: string[];
		message?: string;
		attemptId: string;
		onComplete?: () => void;
		onSkip?: () => void;
	}

	let {
		targetWord,
		suggestions,
		message = `Try using these alternatives instead of "${targetWord}":`,
		attemptId,
		onComplete,
		onSkip
	}: Props = $props();

	let selectedSynonyms = $state<string[]>([]);
	let userSentences = $state<Record<string, string>>({});

	function toggleSynonym(synonym: string) {
		if (selectedSynonyms.includes(synonym)) {
			selectedSynonyms = selectedSynonyms.filter(s => s !== synonym);
		} else {
			selectedSynonyms = [...selectedSynonyms, synonym];
			if (!userSentences[synonym]) {
				userSentences[synonym] = '';
			}
		}
	}

	async function handleComplete() {
		await logEvent({
			attempt_id: attemptId,
			t: Date.now() / 1000,
			type: 'synonym_nudge_completed',
			payload: {
				target_word: targetWord,
				selected_synonyms: selectedSynonyms,
				sentences: userSentences
			}
		});

		if (onComplete) onComplete();
	}

	async function handleSkip() {
		await logEvent({
			attempt_id: attemptId,
			t: Date.now() / 1000,
			type: 'synonym_nudge_skipped',
			payload: {
				target_word: targetWord
			}
		});

		if (onSkip) onSkip();
	}
</script>

<div class="synonym-nudge">
	<h2>📚 Vocabulary Expansion</h2>

	<div class="message">
		{message}
	</div>

	<div class="target-word">
		<strong>Instead of:</strong> <span class="word">{targetWord}</span>
	</div>

	<div class="suggestions">
		<h3>Try these alternatives:</h3>
		<div class="synonym-grid">
			{#each suggestions as synonym}
				<button
					class="synonym-btn"
					class:selected={selectedSynonyms.includes(synonym)}
					onclick={() => toggleSynonym(synonym)}
				>
					{synonym}
				</button>
			{/each}
		</div>
	</div>

	{#if selectedSynonyms.length > 0}
		<div class="practice-area">
			<h3>Practice using these words:</h3>
			{#each selectedSynonyms as synonym}
				<div class="sentence-input">
					<label for={`sentence-${synonym}`}>
						Write a sentence with "<strong>{synonym}</strong>":
					</label>
					<textarea
						id={`sentence-${synonym}`}
						bind:value={userSentences[synonym]}
						placeholder={`Example: This is a ${synonym} opportunity to learn.`}
						rows={2}
					></textarea>
				</div>
			{/each}
		</div>
	{/if}

	<div class="actions">
		<button class="btn-primary" onclick={handleComplete} disabled={selectedSynonyms.length === 0}>
			{selectedSynonyms.length === 0 ? 'Select at least one synonym' : 'Continue'}
		</button>
		<button class="btn-secondary" onclick={handleSkip}>
			Skip
		</button>
	</div>
</div>

<style>
	.synonym-nudge {
		padding: 2rem;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		border-radius: 12px;
		color: white;
		max-width: 700px;
		margin: 0 auto;
	}

	.message {
		font-size: 1.1rem;
		margin-bottom: 1.5rem;
		text-align: center;
	}

	.target-word {
		text-align: center;
		margin-bottom: 2rem;
		font-size: 1.2rem;
	}

	.word {
		background-color: rgba(255, 255, 255, 0.2);
		padding: 0.5rem 1rem;
		border-radius: 6px;
		font-size: 1.3rem;
	}

	.suggestions h3 {
		text-align: center;
		margin-bottom: 1rem;
	}

	.synonym-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
		gap: 0.75rem;
		margin-bottom: 2rem;
	}

	.synonym-btn {
		padding: 0.75rem 1rem;
		background-color: rgba(255, 255, 255, 0.2);
		border: 2px solid rgba(255, 255, 255, 0.4);
		border-radius: 8px;
		color: white;
		font-size: 1rem;
		cursor: pointer;
		transition: all 0.2s;
	}

	.synonym-btn:hover {
		background-color: rgba(255, 255, 255, 0.3);
		transform: translateY(-2px);
	}

	.synonym-btn.selected {
		background-color: rgba(255, 255, 255, 0.9);
		color: #667eea;
		border-color: white;
		font-weight: bold;
	}

	.practice-area {
		background-color: rgba(255, 255, 255, 0.1);
		padding: 1.5rem;
		border-radius: 8px;
		margin-bottom: 2rem;
	}

	.practice-area h3 {
		margin-bottom: 1rem;
		text-align: center;
	}

	.sentence-input {
		margin-bottom: 1rem;
	}

	.sentence-input label {
		display: block;
		margin-bottom: 0.5rem;
		font-size: 0.95rem;
	}

	.sentence-input textarea {
		width: 100%;
		padding: 0.75rem;
		border-radius: 6px;
		border: none;
		font-size: 1rem;
		font-family: inherit;
		resize: vertical;
	}

	.actions {
		display: flex;
		gap: 1rem;
		justify-content: center;
	}

	.btn-primary, .btn-secondary {
		padding: 0.75rem 2rem;
		border: none;
		border-radius: 8px;
		font-size: 1.1rem;
		cursor: pointer;
		transition: all 0.2s;
	}

	.btn-primary {
		background-color: white;
		color: #667eea;
		font-weight: bold;
	}

	.btn-primary:hover:not(:disabled) {
		transform: translateY(-2px);
		box-shadow: 0 4px 12px rgba(0,0,0,0.2);
	}

	.btn-primary:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.btn-secondary {
		background-color: transparent;
		color: white;
		border: 2px solid white;
	}

	.btn-secondary:hover {
		background-color: rgba(255, 255, 255, 0.1);
	}
</style>