<script lang="ts">
	import type { WidgetApi } from '@edgestation/sdk';
	import { feedUrl, parseCalendar, type CalEvent } from './ics.ts';
	import { addDays, countdown, eventsOn, formatters, sameDay, startOfDay, weekStart } from './time.ts';
	import Agenda from './Agenda.svelte';
	import NextUp from './NextUp.svelte';
	import Timeline from './Timeline.svelte';
	import WeekColumns from './WeekColumns.svelte';

	let props: { api: WidgetApi } = $props();
	// `api` does not change. A changed setting mounts the widget again.
	// svelte-ignore state_referenced_locally
	const { api } = props;
	const s = api.settings;
	const view = s.view === 'week' ? 'week' : 'day';
	const fmt = formatters(String(s.hours));
	const ambient = api.surface === 'ambient';
	const feeds = [s.cal1, s.cal2, s.cal3]
		.map((address, calendar) => ({ url: feedUrl(String(address ?? '')), calendar }))
		.filter((f): f is { url: string; calendar: number } => !!f.url);
	/** Days before and after today that the widget reads, and that the arrows can reach. */
	const BACK = 14;
	const AHEAD = 35;

	let now = $state(new Date());
	let events = $state.raw<CalEvent[]>([]);
	let loaded = $state(false);
	let failed = $state(false);
	/** Days (day view) or weeks (week view) away from today, moved by the arrows. */
	let offset = $state(0);
	let selected = $state<CalEvent | null>(null);
	let width = $state(0);
	let height = $state(0);

	interface Cached {
		at: number;
		events: (Omit<CalEvent, 'start' | 'end'> & { start: string; end: string })[];
	}
	const revive = (c: Cached): CalEvent[] =>
		c.events.map((e) => ({ ...e, start: new Date(e.start), end: new Date(e.end) }));

	async function readFeed(url: string, calendar: number): Promise<CalEvent[]> {
		const key = `cache:${url}`;
		try {
			const response = await api.fetch(url);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const today = startOfDay(new Date());
			const { events } = parseCalendar(
				await response.text(),
				calendar,
				addDays(today, -BACK),
				addDays(today, AHEAD + 7)
			);
			const cached: Cached = {
				at: Date.now(),
				events: events.map((e) => ({ ...e, start: e.start.toISOString(), end: e.end.toISOString() }))
			};
			await api.storage.widget.set(key, cached);
			return events;
		} catch (error) {
			failed = true;
			const cached = (await api.storage.widget.get(key)) as Cached | undefined;
			if (cached) return revive(cached);
			throw error;
		}
	}

	const load = async () => {
		failed = false;
		const results = await Promise.allSettled(feeds.map((f) => readFeed(f.url, f.calendar)));
		events = results
			.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
			.sort((a, b) => a.start.getTime() - b.start.getTime());
		loaded = true;
	};

	if (feeds.length) {
		// Show the cached events at once, then refresh them.
		Promise.all(feeds.map((f) => api.storage.widget.get(`cache:${f.url}`))).then((all) => {
			if (loaded) return;
			const cached = (all as (Cached | undefined)[]).filter((c): c is Cached => !!c);
			if (cached.length) {
				events = cached.flatMap(revive).sort((a, b) => a.start.getTime() - b.start.getTime());
				loaded = true;
			}
		});
		api.loading(load());
		api.every(Number(s.refresh || 15) * 60_000, load);
	}
	api.every(30_000, () => {
		const before = now;
		now = new Date();
		// Back to today after midnight, and after a while away from today.
		if (!sameDay(before, now)) offset = 0;
	});

	const today = $derived(startOfDay(now));
	/** The day the day view shows, or the first day of the week the week view shows. */
	const anchor = $derived(
		view === 'day'
			? addDays(today, offset)
			: addDays(weekStart(today, String(s.weekStart)), offset * 7)
	);
	const days = $derived(Array.from({ length: 7 }, (_, i) => addDays(anchor, i)));

	/**
	 * The layout for the size of the cell. Day: the next events when small, a timeline across when
	 * wide, a time grid down when tall. Week: seven columns when there is room, else a list.
	 */
	const layout = $derived.by(() => {
		if (ambient) return 'line';
		if (!width || !height) return 'none';
		if (view === 'day') {
			if (width < 360 || height < 200) return 'next';
			return width / height >= 1.6 ? 'strip' : 'grid';
		}
		return width >= 620 && height >= 220 ? 'columns' : 'agenda';
	});

	const canBack = $derived(view === 'day' ? offset > -BACK : (offset - 1) * 7 >= -BACK);
	const canAhead = $derived(view === 'day' ? offset < AHEAD : (offset + 1) * 7 <= AHEAD);

	const title = $derived.by(() => {
		if (view === 'day') {
			const relative = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : offset === -1 ? 'Yesterday' : '';
			const date = `${fmt.weekdayLong(anchor)}, ${fmt.monthDay(anchor)}`;
			return relative ? `${relative} · ${date}` : date;
		}
		const last = days[6];
		return `${fmt.monthDay(anchor)} – ${anchor.getMonth() === last.getMonth() ? fmt.dayNumber(last) : fmt.monthDay(last)}`;
	});

	/** The one line of closed Ambient: the current or next event of today. */
	const line = $derived.by(() => {
		const timed = eventsOn(events, today).filter((e) => !e.allDay && e.end > now);
		const next = timed[0];
		if (!next) return { text: 'No more events today', when: '' };
		return {
			text: next.title,
			when: next.start <= now ? `until ${fmt.time(next.end)}` : `${fmt.time(next.start)} · ${countdown(now, next.start)}`
		};
	});

	const open = (event: CalEvent) => (selected = event);
	/** Google Calendar's own palette, for the per-calendar color settings. */
	const PALETTE: Record<string, string> = {
		blue: '#4285f4',
		green: '#0b8043',
		red: '#d50000',
		orange: '#f4511e',
		purple: '#8e24aa',
		teal: '#009688',
		yellow: '#f6bf26',
		pink: '#e67c73'
	};
	const colors = [s.color1, s.color2, s.color3].map(
		(c, i) => PALETTE[String(c)] ?? `var(--chart-${i + 1})`
	);
	const color = (event: CalEvent) => colors[event.calendar];
</script>

{#if ambient}
	<div class="ambient">
		<span class="dot" style:--dot={colors[feeds[0]?.calendar ?? 0]}></span>
		<span class="ambient-title">{feeds.length ? line.text : 'Calendar'}</span>
		{#if line.when && feeds.length}<span class="ambient-when">{line.when}</span>{/if}
	</div>
{:else}
	<div class="root" bind:clientWidth={width} bind:clientHeight={height}>
		{#if !feeds.length}
			<div class="empty">
				<p class="big">Add a calendar</p>
				<p>
					In Google Calendar, open your calendar's settings and copy its
					<b>Secret address in iCal format</b>. Paste it into this widget's settings (Settings →
					Pages → tap the widget).
				</p>
			</div>
		{:else}
			{#if layout !== 'next'}
				<header>
					<button class="nav" aria-label="Previous" disabled={!canBack} onclick={() => offset--}>‹</button>
					<button class="title" onclick={() => (offset = 0)} title="Back to today">{title}</button>
					<button class="nav" aria-label="Next" disabled={!canAhead} onclick={() => offset++}>›</button>
					{#if failed}<span class="warn" title="Couldn't refresh. Showing saved events.">!</span>{/if}
				</header>
			{/if}
			<div class="view">
				{#if !loaded}
					<p class="muted center">Loading…</p>
				{:else if layout === 'next'}
					<NextUp {events} {now} {fmt} {color} onselect={open} height={height} />
				{:else if layout === 'strip'}
					<Timeline axis="x" day={anchor} events={eventsOn(events, anchor)} {now} {fmt} {color} range={String(s.dayHours)} onselect={open} />
				{:else if layout === 'grid'}
					<Timeline axis="y" day={anchor} events={eventsOn(events, anchor)} {now} {fmt} {color} range={String(s.dayHours)} onselect={open} />
				{:else if layout === 'columns'}
					<WeekColumns {days} {events} {now} {fmt} {color} onselect={open} />
				{:else if layout === 'agenda'}
					<Agenda {api} {days} {events} {now} {fmt} {color} onselect={open} />
				{/if}
			</div>
		{/if}

		{#if selected}
			<button class="detail" onclick={() => (selected = null)} aria-label="Close">
				<span class="bar" style:background={color(selected)}></span>
				<span class="detail-body">
					<span class="detail-title">{selected.title}</span>
					<span class="detail-when">
						{#if selected.allDay}
							{fmt.weekdayLong(selected.start)}, {fmt.monthDay(selected.start)} · All day
						{:else}
							{fmt.weekdayLong(selected.start)}, {fmt.monthDay(selected.start)} · {fmt.time(selected.start)} – {fmt.time(selected.end)}
						{/if}
					</span>
					{#if selected.location}<span class="detail-line">📍 {selected.location}</span>{/if}
					{#if selected.description}<span class="detail-desc">{selected.description}</span>{/if}
					<span class="muted small">Tap to close</span>
				</span>
			</button>
		{/if}
	</div>
{/if}

<style>
	.root {
		position: relative;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-columns: minmax(0, 1fr);
		height: 100%;
		padding: clamp(8px, min(4cqh, 3cqw), 20px);
		font-size: clamp(13px, min(5.2cqh, 4.2cqw), 20px);
		color: var(--card-foreground);
	}

	header {
		display: flex;
		align-items: center;
		gap: 0.3em;
		margin-bottom: 0.5em;
		min-width: 0;
	}

	button {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0;
		cursor: pointer;
	}

	.nav {
		flex: none;
		width: 1.8em;
		height: 1.8em;
		border-radius: 999px;
		font-size: 1.1em;
		line-height: 1;
		color: var(--muted-foreground);
	}

	.nav:active {
		background: var(--muted);
	}

	.nav:disabled {
		opacity: 0.3;
	}

	.title {
		min-width: 0;
		overflow: hidden;
		font-weight: 600;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.warn {
		display: grid;
		place-items: center;
		flex: none;
		width: 1.2em;
		height: 1.2em;
		margin-left: auto;
		border-radius: 999px;
		font-size: 0.8em;
		font-weight: 700;
		color: var(--background);
		background: var(--destructive);
	}

	.view {
		min-height: 0;
		min-width: 0;
		position: relative;
	}

	.muted {
		color: var(--muted-foreground);
	}

	.small {
		font-size: 0.8em;
	}

	.center {
		display: grid;
		place-items: center;
		height: 100%;
		margin: 0;
	}

	.empty {
		grid-row: 1 / -1;
		align-self: center;
		max-width: 36em;
		font-size: 0.9em;
		line-height: 1.4;
		color: var(--muted-foreground);
	}

	.empty .big {
		margin: 0 0 0.4em;
		font-size: 1.3em;
		font-weight: 600;
		color: var(--card-foreground);
	}

	.empty p {
		margin: 0;
	}

	.detail {
		position: absolute;
		inset: 0;
		display: flex;
		gap: 0.8em;
		padding: clamp(10px, 5cqh, 24px);
		text-align: left;
		background: var(--card);
		border-radius: inherit;
		z-index: 2;
	}

	.bar {
		flex: none;
		width: 0.3em;
		border-radius: 999px;
	}

	.detail-body {
		display: flex;
		flex-direction: column;
		gap: 0.4em;
		min-width: 0;
		overflow: hidden;
	}

	.detail-title {
		font-size: 1.3em;
		font-weight: 600;
		line-height: 1.2;
	}

	.detail-when,
	.detail-line {
		color: var(--muted-foreground);
	}

	.detail-desc {
		display: -webkit-box;
		overflow: hidden;
		white-space: pre-line;
		-webkit-line-clamp: 6;
		line-clamp: 6;
		-webkit-box-orient: vertical;
		font-size: 0.9em;
	}

	/* Closed Ambient: one line, sized by its height. */
	.ambient {
		display: flex;
		align-items: center;
		gap: 18cqh;
		height: 100%;
		padding: 0 30cqh;
		white-space: nowrap;
	}

	.dot {
		flex: none;
		width: 22cqh;
		height: 22cqh;
		border-radius: 999px;
		background: var(--dot);
	}

	.ambient-title {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 36cqh;
		font-weight: 600;
	}

	.ambient-when {
		flex: none;
		margin-left: auto;
		font-size: 30cqh;
		color: var(--muted-foreground);
	}
</style>
