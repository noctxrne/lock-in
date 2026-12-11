# Lock-In Logic Regression Matrix

Use this checklist after changing session, leave, primary-session, or report logic.

## Primary Session

- A day with one session should automatically have a primary session.
- A day with multiple sessions and no primary should show a warning indicator in calendar.
- A day with multiple sessions and no primary should show a `Needs primary` warning in selected-day details.
- A day with multiple sessions and no primary should show a warning in monthly report summary.
- Setting a primary session should clear the warning and use that session for totals.

## Leave Types

- Paid leave / Casual / Sick / LOP / Half-day should show the corresponding leave label.
- Full-day leave should block punch in and manual session creation until removed.
- Marking leave on a day with sessions should require the explicit replace/keep flow.
- Full-day leave should not count as default worked hours in day/report totals.
- Half-day leave (`half_day`, `half_day_morning`, `half_day_afternoon`) should credit half of `requiredWorkHours` and halve the shift target.

## Reports

- Future months should show empty month values (`--`).
- Past months should show month-end net balance and leave taken.
- Present month should show live month layout and remaining leave balance.

## Interaction Safety

- Calendar/Report swipe should work through normal page content.
- Calendar/Report swipe should not work underneath open overlays:
  - month jump
  - note sheet
  - add session
  - edit session
  - primary-session prompt
  - day type sheet
- Keyboard should not hide active text inputs in screen-based forms.
