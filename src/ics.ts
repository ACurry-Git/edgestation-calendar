import ICAL from 'ical.js';

/** One occurrence of an event, with recurrences expanded. */
export interface CalEvent {
	/** Unique per occurrence: the event's UID and its start. */
	id: string;
	title: string;
	start: Date;
	end: Date;
	allDay: boolean;
	location: string;
	description: string;
	/** Index of the calendar in the widget's settings (0, 1 or 2), for its color. */
	calendar: number;
}

export interface ParsedCalendar {
	name: string;
	events: CalEvent[];
}

const MAX_OCCURRENCES = 20_000;

const toDate = (time: ICAL.Time) => time.toJSDate();
const text = (value: unknown) => (typeof value === 'string' ? value : '');

/** Registers the calendar's time zones, so zoned times convert to the right instant. */
function registerZones(root: ICAL.Component) {
	for (const zone of root.getAllSubcomponents('vtimezone')) {
		const tzid = text(zone.getFirstPropertyValue('tzid'));
		if (tzid && !ICAL.TimezoneService.has(tzid)) ICAL.TimezoneService.register(zone);
	}
}

function occurrence(
	item: ICAL.Event,
	start: ICAL.Time,
	end: ICAL.Time,
	calendar: number
): CalEvent | null {
	if (text(item.component.getFirstPropertyValue('status')).toUpperCase() === 'CANCELLED') {
		return null;
	}
	const allDay = start.isDate;
	const startDate = toDate(start);
	let endDate = toDate(end);
	// An event without an end lasts no time, or one day when it is all-day.
	if (endDate <= startDate) {
		endDate = allDay ? new Date(startDate.getTime() + 86_400_000) : startDate;
	}
	return {
		id: `${item.uid}@${startDate.getTime()}`,
		title: item.summary?.trim() || '(No title)',
		start: startDate,
		end: endDate,
		allDay,
		location: text(item.location).trim(),
		description: text(item.description).trim(),
		calendar
	};
}

/**
 * Parses an iCalendar file and returns its name and the occurrences that overlap `from`..`to`.
 * Recurring events are expanded, with their moved and cancelled occurrences applied.
 */
export function parseCalendar(
	ics: string,
	calendar: number,
	from: Date,
	to: Date
): ParsedCalendar {
	const root = new ICAL.Component(ICAL.parse(ics));
	registerZones(root);
	const name = text(root.getFirstPropertyValue('x-wr-calname'));

	// Group the VEVENTs by UID: the series itself, and the occurrences it moved or changed.
	const series = new Map<string, ICAL.Event>();
	const exceptions: ICAL.Event[] = [];
	for (const component of root.getAllSubcomponents('vevent')) {
		const event = new ICAL.Event(component);
		if (event.isRecurrenceException()) exceptions.push(event);
		else series.set(event.uid, event);
	}
	const standalone: ICAL.Event[] = [];
	for (const exception of exceptions) {
		const master = series.get(exception.uid);
		if (master) master.relateException(exception);
		else standalone.push(exception);
	}

	const events: CalEvent[] = [];
	const overlaps = (e: CalEvent | null): e is CalEvent =>
		!!e && e.start < to && (e.end > from || e.start.getTime() >= from.getTime());

	for (const event of [...series.values(), ...standalone]) {
		if (!event.startDate) continue;
		if (!event.isRecurring()) {
			const end = event.endDate ?? event.startDate;
			const one = occurrence(event, event.startDate, end, calendar);
			if (overlaps(one)) events.push(one);
			continue;
		}
		const iterator = event.iterator();
		for (let i = 0, next = iterator.next(); next && i < MAX_OCCURRENCES; i++, next = iterator.next()) {
			if (toDate(next) >= to) break;
			const details = event.getOccurrenceDetails(next);
			const one = occurrence(details.item, details.startDate, details.endDate, calendar);
			if (overlaps(one)) events.push(one);
		}
	}
	events.sort((a, b) => a.start.getTime() - b.start.getTime());
	return { name, events };
}

/** Turns the address the user pasted into one `fetch` accepts (`webcal:` becomes `https:`). */
export function feedUrl(address: string): string | null {
	const trimmed = address.trim();
	if (!trimmed) return null;
	const url = trimmed.replace(/^webcals?:\/\//i, 'https://');
	return /^https?:\/\//i.test(url) ? url : null;
}
