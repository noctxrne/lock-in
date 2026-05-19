# Lock-In Logic Regression Matrix

Use this checklist after changing session, WFH, paid leave, primary-session, calculator, or report logic.

## Primary Session

- A day with one session should automatically have a primary session.
- A day with multiple sessions and no primary should show `No Primary` in calendar.
- A day with multiple sessions and no primary should show a warning in selected-day details.
- A day with multiple sessions and no primary should show a warning in monthly report summary.
- Setting a primary session should clear the warning and use that session for totals.

## Work From Home

- WFH only should count as one full required-work-hours day.
- WFH only should show the WFH label in calendar and history.
- WFH plus one real session should keep the WFH label and use the real session timings.
- WFH plus multiple sessions with one primary should keep the WFH label and use the primary session.
- WFH plus multiple sessions with no primary should show `No Primary` and should not fall back to the default WFH 8h credit.
- Marking WFH on a day with sessions should not delete sessions.
- Creating a session on a WFH day should not remove WFH.

## Paid Leave

- Paid leave only should show the paid leave label.
- Paid leave should block punch in and manual session creation until removed.
- Marking paid leave on a day with sessions should still require the explicit replace/keep flow.
- Paid leave should not count as default worked hours in day/report totals.
- Paid leave should still count as a marked day in the hidden calculation page default valid-time source.

## Calculator

- Hidden calculation page should require `d`, `h`, or `m` input.
- `1d` should equal the current required work hours from Settings.
- Empty valid time should default to marked days times required work hours.
- Default marked days should include session days, paid leave days, and WFH days.
- With overtime toggle off, calculated amount should cap at expected amount.
- With overtime toggle on, selected month net balance should be applied as-is.

## Reports

- Future months should show empty month values except the present year credit bank.
- Past months should show month-end net balance and month-end year bank.
- Present month should show live month layout.
- A WFH day with a real primary session should use session hours in reports, not default WFH credit.
- A WFH-only day should still count as credited work in reports.

## Interaction Safety

- Calendar/Report swipe should work through normal page content.
- Calendar/Report swipe should not work underneath open overlays:
  - month jump
  - note sheet
  - add session
  - edit session
  - primary-session prompt
- Hidden calculation month picker should open on top of the calculation page.
- Keyboard should not hide active text inputs in screen-based forms.
