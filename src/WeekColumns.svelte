<script lang="ts">
	import type { CalEvent } from './ics.ts';
	import { eventsOn, sameDay, type Formatters } from './time.ts';

	let {
		days,
		events,
		now,
		fmt,
		color,
		onselect
	}: {
		days: Date[];
		events: CalEvent[];
		now: Date;
		fmt: Formatters;
		color: (e: CalEvent) => string;
		onselect: (e: CalEvent) => void;
	} = $props();
</script>

<div class="week">
	{#each days as day (day.getTime())}
		{@const list = eventsOn(events, day)}
		{@const today = sameDay(day, now)}
		<section class="day" class:today class:weekend={day.getDay() === 0 || day.getDay() === 6}>
			<p class="head">
				<span class="wd">{fmt.weekday(day)}</span>
				<span class="num">{fmt.dayNumber(day)}</span>
			</p>
			<div class="list">
				{#each list as e (e.id)}
					<button
						class="event"
						class:allday={e.allDay}
						class:past={e.end <= now}
						class:current={!e.allDay && e.start <= now && e.end > now}
						style:--c={color(e)}
						onclick={() => onselect(e)}
					>
						{#if !e.allDay}<span class="time">{fmt.time(e.start, true)}</span>{/if}
						<span class="title">{e.title}</span>
					</button>
				{:else}
					<span class="free">—</span>
				{/each}
			</div>
		</section>
	{/each}
</div>

<style>
	.week {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 0.35em;
		height: 100%;
	}

	.day {
		display: flex;
		flex-direction: column;
		gap: 0.35em;
		min-width: 0;
		min-height: 0;
		padding: 0.35em;
		border-radius: calc(var(--radius) * 0.6);
		background: color-mix(in srgb, var(--muted) 45%, transparent);
	}

	.weekend {
		background: color-mix(in srgb, var(--muted) 25%, transparent);
	}

	.today {
		background: color-mix(in srgb, var(--primary) 14%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary) 50%, transparent);
	}

	.head {
		display: flex;
		align-items: baseline;
		gap: 0.35em;
		margin: 0;
		white-space: nowrap;
	}

	.wd {
		font-size: 0.8em;
		color: var(--muted-foreground);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.num {
		font-weight: 600;
	}

	.today .num {
		display: inline-grid;
		place-items: center;
		min-width: 1.7em;
		height: 1.7em;
		border-radius: 999px;
		color: var(--primary-foreground);
		background: var(--primary);
	}

	.list {
		display: flex;
		flex-direction: column;
		gap: 0.25em;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
	}

	button {
		font: inherit;
		color: inherit;
		border: 0;
		text-align: left;
		cursor: pointer;
	}

	.event {
		display: flex;
		flex-direction: column;
		flex: none;
		padding: 0.25em 0.4em;
		border-left: 0.2em solid var(--c);
		border-radius: calc(var(--radius) * 0.4);
		font-size: 0.85em;
		line-height: 1.2;
		background: color-mix(in srgb, var(--c) 18%, transparent);
	}

	.allday {
		border-left: 0;
		background: color-mix(in srgb, var(--c) 38%, transparent);
	}

	.current {
		box-shadow: 0 0 0 1px var(--c);
		background: color-mix(in srgb, var(--c) 34%, transparent);
	}

	.past {
		opacity: 0.45;
	}

	.time {
		font-size: 0.85em;
		color: var(--muted-foreground);
	}

	.title {
		display: -webkit-box;
		overflow: hidden;
		overflow-wrap: anywhere;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
	}

	.free {
		color: var(--muted-foreground);
		opacity: 0.5;
	}
</style>
