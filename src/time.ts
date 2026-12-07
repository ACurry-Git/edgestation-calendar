import type { CalEvent } from './ics.ts';

export const DAY = 86_400_000;
export const HOUR = 3_600_000;

export function startOfDay(date: Date): Date {
	const d = new Date(date);
	d.setHours(0, 0, 0, 0);
	return d;
}

/** `date` moved by `days` calendar days (DST-safe). */
export function addDays(date: Date, days: number): Date {
	const d = new Date(date);
	d.setDate(d.getDate() + days);
	return d;
}

export const sameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime();

/** The first day of the week holding `date`: today, the last Sunday or the last Monday. */
export function weekStart(date: Date, start: string): Date {
	const day = startOfDay(date);
	if (start === 'today') return day;
	const first = start === 'mon' ? 1 : 0;
	return addDays(day, -((day.getDay() - first + 7) % 7));
}

/** Formatters for the time format setting: `auto`, `12` or `24`. */
export function formatters(hours: string) {
	const hour12 = hours === 'auto' ? undefined : hours === '12';
	const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', hour12 });
	const hour = new Intl.DateTimeFormat(undefined, { hour: 'numeric', hour12 });
	return {
		/** "9:30 AM", or "9 AM" on the hour when `short`. */
		time: (d: Date, short = false) =>
			short && d.getMinutes() === 0 ? hour.format(d) : time.format(d),
		/** An hour mark on a timeline: "9 AM" or "09". */
		hour: (d: Date) => hour.format(d),
		weekday: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format,
		weekdayLong: new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format,
		monthDay: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format,
		dayNumber: new Intl.DateTimeFormat(undefined, { day: 'numeric' }).format
	};
}
export type Formatters = ReturnType<typeof formatters>;

/** The events that touch the day starting at `day`, all-day first, then by start time. */
export function eventsOn(events: CalEvent[], day: Date): CalEvent[] {
	const start = startOfDay(day).getTime();
	const end = addDays(day, 1).getTime();
	return events
		.filter((e) =>
			e.start.getTime() < end &&
			(e.end.getTime() > start || (e.start.getTime() === start && e.end.getTime() === start))
		)
		.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.getTime() - b.start.getTime());
}

/** "in 25 min", "in 2 h 10 min", "now". */
export function countdown(from: Date, to: Date): string {
	const minutes = Math.round((to.getTime() - from.getTime()) / 60_000);
	if (minutes <= 0) return 'now';
	if (minutes < 60) return `in ${minutes} min`;
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return m ? `in ${h} h ${m} min` : `in ${h} h`;
}

export interface Placed {
	event: CalEvent;
	/** The lane of the event in its group of overlapping events, from 0. */
	lane: number;
	/** The number of lanes of that group. */
	lanes: number;
}

/** Lays out timed events side by side where they overlap, like a calendar app. */
export function placeLanes(events: CalEvent[]): Placed[] {
	const sorted = [...events].sort(
		(a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime()
	);
	const placed: Placed[] = [];
	let group: Placed[] = [];
	let laneEnds: number[] = [];
	let groupEnd = -Infinity;
	const close = () => {
		for (const p of group) p.lanes = laneEnds.length;
		group = [];
		laneEnds = [];
	};
	for (const event of sorted) {
		const start = event.start.getTime();
		// A zero-length event still takes 15 minutes of room.
		const end = Math.max(event.end.getTime(), start + 15 * 60_000);
		if (start >= groupEnd) close();
		let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
		if (lane < 0) lane = laneEnds.push(end) - 1;
		else laneEnds[lane] = end;
		const p = { event, lane, lanes: 1 };
		group.push(p);
		placed.push(p);
		groupEnd = Math.max(groupEnd, end);
	}
	close();
	return placed;
}

/** The hours a day timeline shows, from the hours setting: `auto`, `work` or `full`. */
export function hourRange(range: string, timed: CalEvent[], day: Date, now: Date): [number, number] {
	if (range === 'full') return [0, 24];
	if (range === 'work') return [8, 18];
	const base = startOfDay(day).getTime();
	let first = 8;
	let last = 18;
	for (const e of timed) {
		first = Math.min(first, Math.max(0, Math.floor((e.start.getTime() - base) / HOUR)));
		last = Math.max(last, Math.min(24, Math.ceil((e.end.getTime() - base) / HOUR)));
	}
	if (sameDay(now, day)) {
		first = Math.min(first, now.getHours());
		last = Math.max(last, Math.min(24, now.getHours() + 1));
	}
	return [first, last];
}
