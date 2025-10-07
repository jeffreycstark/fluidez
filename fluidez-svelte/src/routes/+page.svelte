<script lang="ts">
	// Home page - will be migrated from React Home.tsx
</script>

<div class="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
	<div class="container mx-auto px-4 py-8">
		{#snippet header()}
			<div class="text-center mb-12">
				<h1 class="text-5xl font-bold text-gray-800 mb-4">
					🌟 Fluidez
				</h1>
				<p class="text-xl text-gray-600 mb-6">
					Intelligent Language Assessment & Tutoring Platform
				</p>
				<p class="text-lg text-gray-500 max-w-2xl mx-auto">
					Experience adaptive learning with real-time speech analysis, personalized interventions,
					and comprehensive CEFR-aligned language assessment.
				</p>
			</div>
		{/snippet}

		{@render header()}

		<div class="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
			{#snippet featureCard(href: string, emoji: string, title: string, description: string, enabled = true)}
				<a
					{href}
					class="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow duration-300 cursor-pointer group {!enabled ? 'opacity-60 cursor-not-allowed' : ''}"
				>
					<div class="text-4xl mb-4 group-hover:scale-110 transition-transform duration-300">{emoji}</div>
					<h3 class="text-xl font-bold text-gray-800 mb-3">{title}</h3>
					<p class="text-gray-600 mb-4">{description}</p>
					<div class="text-blue-600 font-medium">{enabled ? 'Try Now →' : 'Coming Soon'}</div>
				</a>
			{/snippet}

			{@render featureCard(
				'/adaptive-speaking',
				'🎤',
				'Adaptive Speaking',
				'Real-time speech analysis with intelligent interventions based on your speaking patterns.'
			)}

			{@render featureCard(
				'/vocabulary',
				'📚',
				'Vocabulary Mastery',
				'Interactive vocabulary practice with contextual definitions and smart repetition.'
			)}

			{@render featureCard(
				'/placement-test',
				'📊',
				'CEFR Assessment',
				'Comprehensive placement test to determine your current language level (A1-C2).'
			)}

			{@render featureCard(
				'/speaking-flow',
				'🎯',
				'Fluency Training',
				'Structured speaking practice with pause coaching and fluency improvement.'
			)}

			{@render featureCard(
				'/adaptive-reading',
				'📖',
				'Reading Comprehension',
				'Adaptive reading passages with AI-generated questions and automatic difficulty adjustment.'
			)}

			{@render featureCard(
				'#',
				'✍️',
				'Writing Assessment',
				'Automated essay scoring with grammar analysis and style feedback.',
				false
			)}
		</div>

		{#snippet features()}
			<div class="mt-16 bg-white rounded-xl shadow-lg p-8 max-w-4xl mx-auto">
				<h2 class="text-2xl font-bold text-gray-800 mb-6 text-center">Why Choose Fluidez?</h2>

				<div class="grid md:grid-cols-2 gap-6">
					{#each [
						{ emoji: '🧠', title: 'AI-Powered Adaptation', desc: 'Our system analyzes your speech patterns in real-time and provides targeted interventions.' },
						{ emoji: '🎯', title: 'CEFR-Aligned', desc: 'All assessments align with Common European Framework standards (A1-C2).' },
						{ emoji: '⚡', title: 'Real-time Feedback', desc: 'Get immediate insights on vocabulary usage, fluency, and pronunciation.' },
						{ emoji: '📈', title: 'Progress Tracking', desc: 'Comprehensive analytics to track your language learning journey over time.' }
					] as feature}
						<div class="flex items-start space-x-4">
							<div class="text-2xl">{feature.emoji}</div>
							<div>
								<h4 class="font-bold text-gray-800 mb-2">{feature.title}</h4>
								<p class="text-gray-600 text-sm">{feature.desc}</p>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/snippet}

		{@render features()}

		<div class="mt-12 text-center">
			<a
				href="/placement-test"
				class="inline-block bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 px-8 rounded-lg text-lg transition-colors duration-300 shadow-lg hover:shadow-xl"
			>
				Start Your Language Assessment
			</a>
			<p class="text-gray-500 mt-4">
				Take our comprehensive placement test to get started
			</p>
		</div>
	</div>
</div>