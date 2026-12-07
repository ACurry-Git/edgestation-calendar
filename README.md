# Calendar for EdgeStation

Your calendars on the [EdgeStation](https://github.com/chainlist/edgestation) dashboard, as a day
schedule or a week. Works with Google Calendar, Outlook and any calendar that has an iCal (`.ics`)
address. No sign-in and no Google Cloud project: the widget reads your calendar's private iCal feed.

## Views

The widget picks its layout from the size of its cell.

| View | Small cell | Wide cell | Tall cell |
| --- | --- | --- | --- |
| **Day schedule** | Now and next: the current event with its progress, then the coming events with countdowns | A timeline across, opened at the current time | A time grid down |
| **Week** | A list grouped by day | Seven day columns, today highlighted | Seven day columns |

- In the Ambient bar it shows one line: the current or next event of today.
- ‹ › move by a day or a week (two weeks back, five ahead). Tap the title to come back to today.
- Tap an event for its time, location and description.

## Setup

1. Get your calendar's iCal address:
   - **Google Calendar** (on the web): Settings → under *Settings for my calendars*, click the
     calendar → *Integrate calendar* → copy **Secret address in iCal format**.
   - **Outlook**: Settings → Calendar → Shared calendars → *Publish a calendar* → copy the ICS
     link. (Your organization may turn publishing off.)
2. Add **Calendar** to a page, open its settings, and paste the address into *Calendar 1*. Add up
   to two more calendars, each with its own color.

### Settings

- **View**: Day schedule or Week.
- **Hours shown** (day): fit my events (at least 8 AM–6 PM), 8 AM–6 PM, or the whole day.
- **Week starts** (week): today (the next 7 days), Sunday or Monday.
- **Time format**: automatic, 12-hour or 24-hour.
- **Refresh every**: 5, 15 or 30 minutes.

## Good to know

- The secret address lets anyone who has it read that calendar. EdgeStation keeps it in the
  widget's settings on your PC; the widget sends it nowhere but to your calendar provider. If it
  leaks, reset it in Google Calendar's settings, then paste the new one.
- Google's iCal feed can lag a little behind changes you make.
- The feed does not say which invitations you declined, so they show too.
- The widget keeps the last events it read, and shows them (with a **!**) when it cannot refresh.

## Build

```sh
npm ci
npm run build   # dist/main.js
```

To try a change, copy `manifest.json`, `icon.svg` and `dist/` into a folder named `ical-calendar`
in EdgeStation's widgets folder (Settings → Widgets → Installed → Open folder).

Releases are built by `.github/workflows/release.yml`: bump `version` in `manifest.json`, then push
a tag such as `v1.0.1`.

## License

MIT
