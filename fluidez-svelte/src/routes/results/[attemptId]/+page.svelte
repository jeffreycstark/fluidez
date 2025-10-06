<script lang="ts">
	import { page } from '$app/stores';

	const attemptId = $derived($page.params.attemptId);
</script>

<div class="container">
	<h1>📈 Results Dashboard</h1>
	<p>Detailed assessment results for attempt: {attemptId}</p>
	<p>Coming soon: Comprehensive analytics and progress tracking!</p>
	<a href="/" class="back-link">← Back to Home</a>
</div>

<style>
	.container {
		max-width: 800px;
		margin: 2rem auto;
		padding: 2rem;
		text-align: center;
	}

	.back-link {
		display: inline-block;
		margin-top: 2rem;
		color: #4CAF50;
		text-decoration: none;
	}

	.back-link:hover {
		text-decoration: underline;
	}
</style>