<script lang="ts">
	import type { WidgetApi } from '@edgestation/sdk';
	import type { CalEvent } from './ics.ts';
	import { addDays, eventsOn, sameDay, startOfDay, type Formatters } from './time.ts';

	let {
		api,
		days,
		events,
		now,
		fmt,
		color,
		onselect
	}: {
		api: WidgetApi;
		days: Date[];
		events: CalEvent[];
		now: Date;
		fmt: Formatters;
		color: (e: CalEvent) => string;
		onselect: (e: CalEvent) => void;
	} = $props();

	const groups = $derived(
		days.map((day) => ({ day, list: eventsOn(events, day) })).filter((g) => g.list.length)
	);
	const name = (day: Date) => {
		const today = startOfDay(now);
		if (sameDay(day, today)) return 'Today';
		if (sameDay(day, addDays(today, 1))) return 'Tomorrow';
		return `${fmt.weekdayLong(day)}, ${fmt.monthDay(day)}`;
	};
</script>

<!-- This holds the overlay scrollbars of the list. -->
<div class="agenda">
	<div class="scroll" {@attach (el) => api.scrollbars(el)}>
		{#each groups as g (g.day.getTime())}
			<p class="day" class:today={sameDay(g.day, now)}>{name(g.day)}</p>
			{#each g.list as e (e.id)}
				<button
					class="event"
					class:past={e.end <= now}
					style:--c={color(e)}
					onclick={() => onselect(e)}
				>
					<span class="time">{e.allDay ? 'All day' : fmt.time(e.start)}</span>
					<span class="bar"></span>
					<span class="title">{e.title}</span>
				</button>
			{/each}
		{:else}
			<p class="free">No events this week</p>
		{/each}
	</div>
</div>

<style>
	.agenda {
		position: relative;
		height: 100%;
	}

	.scroll {
		height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.day {
		margin: 0.6em 0 0.25em;
		font-size: 0.8em;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--muted-foreground);
	}

	.day:first-child {
		margin-top: 0;
	}

	.today {
		color: var(--primary);
	}

	.event {
		display: grid;
		grid-template-columns: 5.2em auto minmax(0, 1fr);
		align-items: center;
		gap: 0.5em;
		width: 100%;
		padding: 0.2em 0;
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		text-align: left;
		cursor: pointer;
	}

	.past {
		opacity: 0.45;
	}

	.time {
		font-size: 0.85em;
		color: var(--muted-foreground);
		font-variant-numeric: tabular-nums;
	}

	.bar {
		width: 0.25em;
		height: 1.1em;
		border-radius: 999px;
		background: var(--c);
	}

	.title {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.free {
		margin: 0;
		color: var(--muted-foreground);
	}
</style>
