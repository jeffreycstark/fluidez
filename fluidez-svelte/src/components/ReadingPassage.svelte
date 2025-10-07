<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import type { ReadingPassage } from '../machines/adaptiveReadingMachine';

	interface Props {
		passage: ReadingPassage;
		onFinishReading: (metrics: {
			reading_speed_wpm: number;
			time_spent_reading: number;
			scroll_behavior: {
				total_scrolls: number;
				pause_duration: number;
				backtrack_count: number;
			};
			engagement_score: number;
			estimated_comprehension: number;
		}) => void;
	}

	let { passage, onFinishReading }: Props = $props();

	let startTime = 0;
	let scrollCount = 0;
	let lastScrollY = 0;
	let backtrackCount = 0;
	let pauseStartTime = 0;
	let totalPauseDuration = 0;
	let articleElement: HTMLElement | null = $state(null);
	let timeElapsed = $state(0);
	let timerInterval: number | null = null;

	onMount(() => {
		startTime = Date.now();

		// Start timer display
		timerInterval = window.setInterval(() => {
			timeElapsed = Math.floor((Date.now() - startTime) / 1000);
		}, 1000);

		// Track scrolling behavior
		if (articleElement) {
			articleElement.addEventListener('scroll', handleScroll);
		}

		// Track mouse activity for pause detection
		document.addEventListener('mousemove', handleMouseMove);
		pauseStartTime = Date.now();
	});

	onDestroy(() => {
		if (timerInterval) {
			clearInterval(timerInterval);
		}
		if (articleElement) {
			articleElement.removeEventListener('scroll', handleScroll);
		}
		document.removeEventListener('mousemove', handleMouseMove);
	});

	function handleScroll(event: Event) {
		const target = event.target as HTMLElement;
		scrollCount++;

		// Detect backtracking (scrolling up)
		if (target.scrollTop < lastScrollY) {
			backtrackCount++;
		}
		lastScrollY = target.scrollTop;

		// Reset pause timer on scroll
		pauseStartTime = Date.now();
	}

	function handleMouseMove() {
		// If mouse moves after 2+ seconds of inactivity, count as pause
		const now = Date.now();
		if (pauseStartTime && now - pauseStartTime > 2000) {
			totalPauseDuration += (now - pauseStartTime) / 1000;
		}
		pauseStartTime = now;
	}

	function finishReading() {
		const totalTime = (Date.now() - startTime) / 1000; // seconds
		const wordCount = passage.word_count;
		const readingSpeedWPM = (wordCount / totalTime) * 60;

		onFinishReading({
			reading_speed_wpm: readingSpeedWPM,
			time_spent_reading: totalTime,
			scroll_behavior: {
				total_scrolls: scrollCount,
				pause_duration: totalPauseDuration,
				backtrack_count: backtrackCount
			},
			engagement_score: 0, // Will be calculated by machine
			estimated_comprehension: 0 // Will be calculated by machine
		});
	}

	// Format time as MM:SS
	function formatTime(seconds: number): string {
		const mins = Math.floor(seconds / 60);
		const secs = seconds % 60;
		return `${mins}:${secs.toString().padStart(2, '0')}`;
	}
</script>

<div class="reading-container">
	<div class="header">
		<div class="passage-info">
			<h2>{passage.title}</h2>
			<div class="meta">
				<span class="badge level-{passage.cefr_level}">{passage.cefr_level}</span>
				<span class="word-count">{passage.word_count} words</span>
				<span class="est-time">Est. {Math.ceil(passage.estimated_reading_time / 60)} min</span>
			</div>
		</div>
		<div class="timer">
			<div class="time-display">{formatTime(timeElapsed)}</div>
			<div class="timer-label">Reading Time</div>
		</div>
	</div>

	<article class="passage-content" bind:this={articleElement}>
		{@html passage.content.replace(/\n/g, '<br><br>')}
	</article>

	<div class="actions">
		<button class="btn-finish" onclick={finishReading}>
			I'm Done Reading →
		</button>
		<div class="reading-tips">
			<small>📖 Read carefully - you'll answer questions about this passage next</small>
		</div>
	</div>
</div>

<style>
	.reading-container {
		max-width: 800px;
		margin: 0 auto;
	}

	.header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		margin-bottom: 2rem;
		gap: 2rem;
	}

	.passage-info {
		flex: 1;
	}

	.passage-info h2 {
		margin: 0 0 0.75rem 0;
		color: #1a1a1a;
		font-size: 1.75rem;
	}

	.meta {
		display: flex;
		gap: 1rem;
		flex-wrap: wrap;
		align-items: center;
		font-size: 0.9rem;
		color: #666;
	}

	.badge {
		padding: 0.25rem 0.75rem;
		border-radius: 12px;
		font-weight: 600;
		font-size: 0.85rem;
	}

	.level-A1, .level-A2 { background: #E3F2FD; color: #1976D2; }
	.level-B1, .level-B2 { background: #E8F5E9; color: #388E3C; }
	.level-C1, .level-C2 { background: #FFF3E0; color: #F57C00; }

	.timer {
		text-align: center;
		padding: 1rem;
		background: #f8f9fa;
		border-radius: 12px;
		min-width: 120px;
	}

	.time-display {
		font-size: 2rem;
		font-weight: 700;
		color: #4CAF50;
		font-variant-numeric: tabular-nums;
	}

	.timer-label {
		font-size: 0.75rem;
		color: #666;
		text-transform: uppercase;
		letter-spacing: 0.5px;
		margin-top: 0.25rem;
	}

	.passage-content {
		background: white;
		padding: 2.5rem;
		border-radius: 16px;
		box-shadow: 0 4px 6px rgba(0,0,0,0.07);
		line-height: 1.8;
		font-size: 1.1rem;
		color: #2c3e50;
		max-height: 500px;
		overflow-y: auto;
		margin-bottom: 2rem;
	}

	.passage-content::-webkit-scrollbar {
		width: 8px;
	}

	.passage-content::-webkit-scrollbar-track {
		background: #f1f1f1;
		border-radius: 4px;
	}

	.passage-content::-webkit-scrollbar-thumb {
		background: #888;
		border-radius: 4px;
	}

	.passage-content::-webkit-scrollbar-thumb:hover {
		background: #555;
	}

	.actions {
		text-align: center;
	}

	.btn-finish {
		padding: 1rem 3rem;
		font-size: 1.15rem;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		color: white;
		border: none;
		border-radius: 12px;
		cursor: pointer;
		font-weight: 600;
		transition: all 0.3s ease;
		box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
	}

	.btn-finish:hover {
		transform: translateY(-2px);
		box-shadow: 0 6px 20px rgba(102, 126, 234, 0.5);
	}

	.reading-tips {
		margin-top: 1rem;
		color: #666;
	}
</style>
