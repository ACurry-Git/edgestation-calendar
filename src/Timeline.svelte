<script lang="ts">
	import { untrack } from 'svelte';
	import type { CalEvent } from './ics.ts';
	import { HOUR, hourRange, placeLanes, sameDay, startOfDay, type Formatters } from './time.ts';

	let {
		day,
		events,
		now,
		fmt,
		color,
		range,
		onselect,
		axis
	}: {
		day: Date;
		events: CalEvent[];
		now: Date;
		fmt: Formatters;
		color: (e: CalEvent) => string;
		range: string;
		onselect: (e: CalEvent) => void;
		/** `x`: hours run across (wide cells). `y`: hours run down (tall cells). */
		axis: 'x' | 'y';
	} = $props();

	/** The least room an hour gets, in CSS px. More hours than fit make the timeline scroll. */
	const HOUR_PX = $derived(axis === "x" ? 140 : 52);

	const allDay = $derived(events.filter((e) => e.allDay));
	const timed = $derived(events.filter((e) => !e.allDay));
	const hours = $derived(hourRange(range, timed, day, now));
	const origin = $derived(startOfDay(day).getTime() + hours[0] * HOUR);
	const span = $derived((hours[1] - hours[0]) * HOUR);
	const pos = (t: number) => Math.min(100, Math.max(0, ((t - origin) / span) * 100));
	/** The timed events that show in the hours on screen. */
	const placed = $derived(
		placeLanes(timed.filter((e) => e.end.getTime() > origin && e.start.getTime() < origin + span))
	);
	const marks = $derived(
		Array.from({ length: hours[1] - hours[0] + 1 }, (_, i) => hours[0] + i)
	);
	const isToday = $derived(sameDay(day, now));

	/** Where an event goes: along the time axis by its times, across it by its lane. */
	function box(p: { event: CalEvent; lane: number; lanes: number }) {
		const start = pos(p.event.start.getTime());
		const end = Math.max(pos(p.event.end.getTime()), start + (15 * 60_000 / span) * 100);
		const along = `${start}%`;
		const length = `${Math.min(100, end) - start}%`;
		// Across the time axis, a lane gets an equal share of the room, but in a wide timeline at most
		// 30% of the height (4.5em at least), so a lone event is a bar rather than a block filling the height.
		const share = axis === 'x' ? `min(${100 / p.lanes}%, max(4.5em, 30%))` : `${100 / p.lanes}%`;
		const across = `calc(${share} * ${p.lane})`;
		const thickness = share;
		return axis === 'x'
			? `left:${along};width:${length};top:${across};height:${thickness}`
			: `top:${along};height:${length};left:${across};width:${thickness}`;
	}

	let scroller: HTMLElement | undefined = $state();
	// Bring now (or the first event) into view, an hour early: when the view opens or the day
	// changes, not on every tick of the clock, so a scroll by hand stays.
	$effect(() => {
		if (!scroller) return;
		day.getTime();
		hours[0];
		hours[1];
		const el = scroller;
		// After the layout, when the scroll size is known.
		requestAnimationFrame(() => untrack(() => scrollToNow(el)));
	});
	function scrollToNow(scroller: HTMLElement) {
		const target = isToday ? now.getTime() : (timed[0]?.start.getTime() ?? origin);
		const fraction = Math.max(0, (target - HOUR - origin) / span);
		if (axis === 'x') scroller.scrollLeft = fraction * scroller.scrollWidth;
		else scroller.scrollTop = fraction * scroller.scrollHeight;
	}
</script>

<div class="tl {axis}">
	{#if allDay.length}
		<div class="allday">
			{#each allDay as e (e.id)}
				<button class="chip" style:--c={color(e)} onclick={() => onselect(e)}>{e.title}</button>
			{/each}
		</div>
	{/if}

	<div class="scroll" bind:this={scroller}>
		<div
			class="canvas"
			style={axis === 'x'
				? `min-width:${marks.length * HOUR_PX}px`
				: `min-height:${marks.length * HOUR_PX}px`}
		>
			<div class="marks">
				{#each marks.slice(0, -1) as h (h)}
					<span class="mark" style={axis === 'x' ? `left:${pos(origin + (h - hours[0]) * HOUR)}%` : `top:${pos(origin + (h - hours[0]) * HOUR)}%`}>
						{fmt.hour(new Date(origin + (h - hours[0]) * HOUR))}
					</span>
				{/each}
			</div>
			<div class="lanes">
				{#each marks as h (h)}
					<span class="line" style={axis === 'x' ? `left:${pos(origin + (h - hours[0]) * HOUR)}%` : `top:${pos(origin + (h - hours[0]) * HOUR)}%`}></span>
				{/each}
				{#each placed as p (p.event.id)}
					<button
						class="event"
						class:past={p.event.end <= now}
						class:current={p.event.start <= now && p.event.end > now}
						style="{box(p)};--c:{color(p.event)}"
						onclick={() => onselect(p.event)}
					>
						<span class="inner">
							<span class="title">{p.event.title}</span>
							<span class="time">{fmt.time(p.event.start)} – {fmt.time(p.event.end)}</span>
						</span>
					</button>
				{/each}
				{#if isToday && now.getTime() >= origin && now.getTime() <= origin + span}
					<span class="now" style={axis === 'x' ? `left:${pos(now.getTime())}%` : `top:${pos(now.getTime())}%`}></span>
				{/if}
			</div>
		</div>
	</div>
	{#if !events.length}
		<p class="free">No events</p>
	{/if}
</div>

<style>
	.tl {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.4em;
		height: 100%;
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

	.allday {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3em;
		max-height: 3.6em;
		overflow: hidden;
	}

	.chip {
		max-width: 100%;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		padding: 0.15em 0.6em;
		border-radius: 999px;
		font-size: 0.85em;
		background: color-mix(in srgb, var(--c) 30%, transparent);
	}

	.scroll {
		flex: 1;
		min-height: 0;
		overflow: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
	}

	.canvas {
		position: relative;
		display: grid;
		width: 100%;
		height: 100%;
	}

	.x .canvas {
		grid-template-rows: auto minmax(0, 1fr);
	}

	.y .canvas {
		grid-template-columns: auto minmax(0, 1fr);
	}

	.marks {
		position: relative;
		font-size: 0.75em;
		color: var(--muted-foreground);
	}

	.x .marks {
		height: 1.6em;
	}

	.y .marks {
		width: 4.2em;
	}

	.mark {
		position: absolute;
		white-space: nowrap;
	}

	.x .mark {
		padding-left: 0.3em;
	}

	.y .mark {
		right: 0.6em;
		transform: translateY(-50%);
	}

	.y .mark:first-child {
		transform: none;
	}

	.lanes {
		position: relative;
	}

	.line {
		position: absolute;
		background: var(--border);
	}

	.x .line {
		top: 0;
		bottom: 0;
		width: 1px;
	}

	.y .line {
		left: 0;
		right: 0;
		height: 1px;
	}

	.event {
		position: absolute;
		padding: 2px;
		container-type: size;
	}

	.inner {
		display: flex;
		flex-direction: column;
		height: 100%;
		padding: 0.3em 0.5em;
		overflow: hidden;
		border-left: 0.25em solid var(--c);
		border-radius: calc(var(--radius) * 0.5);
		background: color-mix(in srgb, var(--c) 24%, var(--card));
	}

	.current .inner {
		background: color-mix(in srgb, var(--c) 40%, var(--card));
		box-shadow: 0 0 0 1px var(--c);
	}

	/* Past events fade into the card (not with opacity, which would show the hour lines). */
	.past .inner {
		color: var(--muted-foreground);
		background: color-mix(in srgb, var(--c) 10%, var(--card));
		border-left-color: color-mix(in srgb, var(--c) 50%, var(--card));
	}

	.title {
		display: -webkit-box;
		overflow: hidden;
		font-weight: 600;
		line-height: 1.2;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
	}

	.time {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 0.8em;
		color: var(--muted-foreground);
	}

	/* Short events show only their title, on one line. */
	@container (max-height: 40px) {
		.time {
			display: none;
		}

		.title {
			white-space: nowrap;
		}
	}

	@container (max-width: 70px) {
		.time {
			display: none;
		}
	}

	.now {
		position: absolute;
		z-index: 1;
		background: var(--destructive);
		pointer-events: none;
	}

	.x .now {
		top: -0.3em;
		bottom: 0;
		width: 2px;
	}

	.y .now {
		left: -0.3em;
		right: 0;
		height: 2px;
	}

	.free {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		color: var(--muted-foreground);
		pointer-events: none;
	}
</style>
