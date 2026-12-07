<script lang="ts">
	import type { CalEvent } from './ics.ts';
	import { addDays, countdown, eventsOn, sameDay, startOfDay, type Formatters } from './time.ts';

	let {
		events,
		now,
		fmt,
		color,
		onselect,
		height
	}: {
		events: CalEvent[];
		now: Date;
		fmt: Formatters;
		color: (e: CalEvent) => string;
		onselect: (e: CalEvent) => void;
		height: number;
	} = $props();

	const today = $derived(startOfDay(now));
	const allDay = $derived(eventsOn(events, today).filter((e) => e.allDay));
	const current = $derived(events.filter((e) => !e.allDay && e.start <= now && e.end > now));
	/** Timed events still to start, over the next week. */
	const upcoming = $derived(
		events.filter((e) => !e.allDay && e.start > now && e.start < addDays(today, 7))
	);
	/** About how many rows fit: each upcoming row is ~2.6em of a ~16px font. */
	const rows = $derived(Math.max(1, Math.floor((height - 40 - current.length * 70) / 44)));
	const label = (e: CalEvent) =>
		sameDay(e.start, now)
			? countdown(now, e.start)
			: sameDay(e.start, addDays(today, 1))
				? 'Tomorrow'
				: fmt.weekday(e.start);
	const progress = (e: CalEvent) =>
		Math.min(100, ((now.getTime() - e.start.getTime()) / (e.end.getTime() - e.start.getTime())) * 100);
</script>

<div class="next">
	<p class="head">
		{fmt.weekday(now)} {fmt.monthDay(now)}
		{#each allDay.slice(0, 2) as e (e.id)}
			<button class="chip" style:--c={color(e)} onclick={() => onselect(e)}>{e.title}</button>
		{/each}
	</p>

	{#each current as e (e.id)}
		<button class="now" style:--c={color(e)} onclick={() => onselect(e)}>
			<span class="tag">Now · until {fmt.time(e.end)}</span>
			<span class="title">{e.title}</span>
			<span class="track"><span class="fill" style:width="{progress(e)}%"></span></span>
		</button>
	{/each}

	{#each upcoming.slice(0, rows) as e (e.id)}
		<button class="row" style:--c={color(e)} onclick={() => onselect(e)}>
			<span class="bar"></span>
			<span class="body">
				<span class="title">{e.title}</span>
				<span class="when">{fmt.time(e.start)} · {label(e)}</span>
			</span>
		</button>
	{:else}
		{#if !current.length}
			<p class="none">Nothing coming up this week</p>
		{/if}
	{/each}
</div>

<style>
	.next {
		display: flex;
		flex-direction: column;
		gap: 0.5em;
		height: 100%;
		overflow: hidden;
	}

	button {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0;
		text-align: left;
		cursor: pointer;
	}

	.head {
		display: flex;
		align-items: center;
		gap: 0.4em;
		margin: 0;
		overflow: hidden;
		white-space: nowrap;
		font-size: 0.85em;
		color: var(--muted-foreground);
	}

	.chip {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		padding: 0.1em 0.5em;
		border-radius: 999px;
		color: var(--card-foreground);
		background: color-mix(in srgb, var(--c) 30%, transparent);
	}

	.now {
		display: flex;
		flex-direction: column;
		gap: 0.25em;
		padding: 0.5em 0.7em;
		border-radius: calc(var(--radius) * 0.75);
		background: color-mix(in srgb, var(--c) 22%, transparent);
	}

	.tag {
		font-size: 0.8em;
		font-weight: 600;
		color: var(--c);
	}

	.title {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-weight: 600;
	}

	.track {
		height: 0.25em;
		border-radius: 999px;
		background: color-mix(in srgb, var(--c) 25%, transparent);
		overflow: hidden;
	}

	.fill {
		display: block;
		height: 100%;
		background: var(--c);
	}

	.row {
		display: flex;
		gap: 0.6em;
		min-width: 0;
	}

	.bar {
		flex: none;
		width: 0.25em;
		border-radius: 999px;
		background: var(--c);
	}

	.body {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.when {
		font-size: 0.85em;
		color: var(--muted-foreground);
	}

	.none {
		margin: auto 0;
		color: var(--muted-foreground);
	}
</style>
