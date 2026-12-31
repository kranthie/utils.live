const datetimeNotes = {
  "datetime/age-calculator": {
    heading: "Check an anniversary at month end",
    text: "Enter a reference date to reproduce an age on a particular day. A February 29 birthday falls on February 28 in shorter years here, then returns to February 29 in leap years.",
  },
  "datetime/calendar-generator": {
    heading: "Check which weekday starts the month",
    text: "Generate January 2025 to see the first day under Wednesday. The grid starts on Sunday and uses spaces for alignment, so paste it into a monospaced editor.",
  },
  "datetime/countdown-calculator": {
    heading: "Pin a countdown to a release instant",
    text: "Include Z or a numeric offset when sharing a deadline across regions. The result compares your target with the current clock at calculation time. Run it again to refresh the remaining time.",
  },
  "datetime/cron-builder": {
    heading: "Schedule a month-end job carefully",
    text: "Five-field cron can check dates 28 through 31, which can trigger four runs in a month. For a last-day job, check that tomorrow is the first in the scheduler’s time zone before doing the work.",
  },
  "datetime/cron-next-runs": {
    heading: "Preview the next clock change",
    text: "Try 30 1 * * * in America/New_York starting just before the clocks move back. Both occurrences of the repeated time appear with distinct UTC instants. The starting instant itself is excluded.",
  },
  "datetime/cron-parser": {
    heading: "Read the sixth cron field correctly",
    text: "This parser reads a sixth field as a trailing year. For a scheduler with a leading seconds field, separate that field before pasting so the minute and hour positions stay aligned.",
  },
  "datetime/cron-to-english": {
    heading: "Check how cron combines days",
    text: "Try 0 9 1 * 1. The two restricted day fields mean the first of each month or any Monday. For a first-Monday job, that expression would trigger extra runs.",
  },
  "datetime/cron-validator": {
    heading: "Separate syntax checks from real run dates",
    text: "A schedule like 0 8 31 2 * can pass field checks because 31 is a valid day number. Preview the next runs to catch combinations that never occur, such as February 31.",
  },
  "datetime/date-add-subtract": {
    heading: "Move a deadline across a short month",
    text: "Adding one month to January 31, 2024 gives February 29. Years and months are combined first and limited to the last available day. A day added afterward advances the UTC instant by 24 hours.",
  },
  "datetime/date-difference": {
    heading: "Compare elapsed time between logs",
    text: "A pair of timestamps 23 hours apart can cross midnight and still show zero whole days. The difference is absolute, and months and years use average lengths. The seconds count includes only completed seconds, even when the input has nanoseconds.",
  },
  "datetime/date-formatter": {
    heading: "Keep labels intact in a UTC pattern",
    text: "Try YYYY-MM-DD [at] HH [hours] mm [minutes]. Brackets protect literal words from token replacement. Uppercase MM selects the month, lowercase mm selects minutes, and Z prints the UTC offset.",
  },
  "datetime/date-parser": {
    heading: "Find why a timestamp changed days",
    text: "Compare the parsed ISO value with the original offset. A late evening in a western time zone can already be tomorrow in UTC, which is the basis for the displayed date parts and weekday.",
  },
  "datetime/date-range-generator": {
    heading: "Build a recurring monthly checklist",
    text: "Start on January 31 and select a monthly step. February uses its last day and March returns to the 31st. The end date appears only when a step lands on it, with up to 1,000 dates per range.",
  },
  "datetime/date-to-words": {
    heading: "Disambiguate dates before spelling them out",
    text: "Numeric dates such as 4/7/2026 use month first. Write 4 July 2026 or 2026-07-04 for July 4, then compare the month-first and day-first wording for your audience.",
  },
  "datetime/day-of-year": {
    heading: "Index daily files across leap years",
    text: "January 1 is day 1. Compare March 1 in 2023 and 2024 to see the index shift from 60 to 61. The progress percentage includes the selected UTC day.",
  },
  "datetime/days-in-month": {
    heading: "Set the year for a February check",
    text: "Use 2024-02 to pin both fields in one input. A bare 2 uses the year option or the current year, so the answer can change between runs in different years.",
  },
  "datetime/duration-calculator": {
    heading: "Add recording lengths without clock rollover",
    text: "Two fields mean minutes and seconds, while three fields include hours. Durations can exceed 24 hours. Use decimal seconds with up to nine places when combining precise clip lengths.",
  },
  "datetime/duration-formatter": {
    heading: "Read a millisecond timer at a glance",
    text: "Paste 90061000 to get one day, one hour, one minute and one second. Supply whole milliseconds, so a log reporting 1.25 seconds needs an input of 1250.",
  },
  "datetime/english-to-cron": {
    heading: "Turn a weekday reminder into cron",
    text: "Try “every weekday at 9 am” for the five-field schedule 0 9 * * 1-5. Minute steps restart every hour, so “every 7 minutes” cannot maintain a uniform gap across the hour.",
  },
  "datetime/epoch-converter": {
    heading: "Preserve precision when joining event logs",
    text: "Choose the unit from the log format before comparing timestamps. The exact epoch values preserve nanoseconds, while the Excel serial and Julian day displays round to six decimal places.",
  },
  "datetime/excel-date-converter": {
    heading: "Recover the time in a spreadsheet serial",
    text: "In the 1900 date system, 45658.5 represents noon UTC on January 1, 2025. The decimal part is a fraction of a day. Serial 60 is reserved for a nonexistent February 29. Choose seconds for a Unix timestamp near 1970.",
  },
  "datetime/holiday-lookup": {
    heading: "Compare holiday dates with a team calendar",
    text: "Select US or International to review the listed dates and weekdays. The built-in rules show calendar dates, so confirm observed days off and historical exceptions against your team’s own schedule.",
  },
  "datetime/ical-generator": {
    heading: "Give an all-day event the right end",
    text: "For a one-day event on May 3, leave the end blank or enter May 4. The all-day end is exclusive. For timed meetings, include an offset when a local hour repeats. The export uses whole UTC seconds.",
  },
  "datetime/ical-parser": {
    heading: "Distinguish local events from UTC events",
    text: "Check each event’s start for a trailing Z, a named time zone in brackets, or a time without either. A time with neither is floating and needs local context before comparison.",
  },
  "datetime/interval-calculator": {
    heading: "Count completed polling intervals",
    text: "For a 500 ms interval over 60 seconds, expect 120 executions. The count starts after one full interval. Add a separate initial call if the application also polls immediately.",
  },
  "datetime/iso8601-converter": {
    heading: "Choose the right year for weekly reports",
    text: "January 1, 2021 belongs to ISO week 2020-W53, while its ordinal date is 2021-001. Use the full week label as the grouping key so the report stays together at New Year.",
  },
  "datetime/julian-day-converter": {
    heading: "Look up a calendar day by number",
    text: "Enter 2451545 to recover January 1, 2000. Auto treats numbers with up to eight integer digits as whole Julian Day Numbers. Choose seconds to interpret zero as the Unix epoch. For fractional days tied to a precise instant, use the epoch converter’s Julian day output.",
  },
  "datetime/leap-year-checker": {
    heading: "Test the century exception",
    text: "Compare 1900, 2000 and 2100 when testing a calendar widget. All three divide evenly by four, but only 2000 divides evenly by 400 and has 29 days in February.",
  },
  "datetime/meeting-planner": {
    heading: "Find a short overlap across time zones",
    text: "Enter Asia/Kolkata and Asia/Kathmandu with business hours from 9 to 10. The shared window lasts 45 minutes. The planner uses current offsets, so recheck the meeting date if a region changes clocks.",
  },
  "datetime/quarter-calculator": {
    heading: "Set calendar-quarter query boundaries",
    text: "For a date in May, Q2 runs from April 1 through June 30. To filter UTC timestamps, use April 1 inclusive and July 1 exclusive so late events on June 30 are included.",
  },
  "datetime/rate-limiter-calculator": {
    heading: "Distinguish refill pace from burst capacity",
    text: "With 100 requests per minute, evenly spaced calls are 600 milliseconds apart. A token bucket with capacity 10 can allow several calls together when full. The refill rate determines the sustained pace.",
  },
  "datetime/relative-time": {
    heading: "Check how recent a logged event is",
    text: "Use a timestamp with its UTC offset to compare it with the current clock. Differences under five seconds read “just now,” and longer spans use approximate month and year lengths.",
  },
  "datetime/rfc2822-converter": {
    heading: "Prepare a mail date from an ISO instant",
    text: "The mail-style result uses English weekday and month abbreviations and a +0000 offset. Check the accompanying ISO value for milliseconds, since the mail date shows only whole seconds.",
  },
  "datetime/time-12h-24h-converter": {
    heading: "Tell noon from midnight",
    text: "12 AM becomes hour 00 and 12 PM becomes hour 12. Include seconds, even zero seconds, when copying a value into a system that expects all three clock fields.",
  },
  "datetime/time-parser": {
    heading: "Index events by seconds since midnight",
    text: "A time of 2 PM is 50,400 seconds after midnight. The total is useful for sorting events within a single day. Include the date separately if the sequence crosses midnight.",
  },
  "datetime/timezone-converter": {
    heading: "Choose the correct repeated local hour",
    text: "When the clock moves back, a local time can occur twice. Select the earlier or later occurrence to match the source log, or include its explicit offset so the instant is already fixed.",
  },
  "datetime/timezone-list": {
    heading: "Find a zone by city name",
    text: "Search for “New York” to find America/New_York. Use the full identifier in a conversion or schedule. The displayed clock shows the current local time, which can differ from the offset on a future date.",
  },
  "datetime/unix-timestamp": {
    heading: "Resolve short or negative timestamps",
    text: "Choose milliseconds explicitly for a value such as 1000 near the Unix epoch. Auto treats it as seconds based on digit count. A negative value represents an instant before January 1, 1970 UTC.",
  },
  "datetime/utc-converter": {
    heading: "Set the direction for a wall clock",
    text: "Choose To UTC when a clock reading belongs to the selected local zone. Choose From UTC to display an offset-free UTC reading locally. A supplied offset fixes the instant in either direction.",
  },
  "datetime/vcard-generator": {
    heading: "Keep contact details in the right fields",
    text: "Enter the street and city separately and type punctuation normally. The generator escapes commas and semicolons in text, keeps multiline notes together and folds long lines for the vCard file.",
  },
  "datetime/vcard-parser": {
    heading: "Check a contact export for alternate numbers",
    text: "Paste several cards to compare names, organizations, email addresses and phones. Repeated phone or email fields appear together. A structured name supplies the display name when the formatted name is missing.",
  },
  "datetime/week-number": {
    heading: "Build an ISO week key",
    text: "December 30, 2024 is Monday of week 1 in 2025. Pair the week number with the reported week year to group all seven days together, even across a calendar-year boundary.",
  },
  "datetime/workdays-calculator": {
    heading: "Count days in an inclusive work window",
    text: "A Friday through Monday range contains four calendar days and two weekdays. Both UTC dates are included even for partial days. Weekend exclusion leaves holidays in the count.",
  },
  "datetime/world-clock": {
    heading: "Check the date before sending an invite",
    text: "Enter comma-separated zone names such as Pacific/Auckland and America/Los_Angeles. Each row uses the same reference instant. Compare the weekday and date as well as the hour when teams are a day apart.",
  },
};

export default datetimeNotes;
