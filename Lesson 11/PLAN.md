# Pomodoro Timer Plan

## Problem and approach

Build a vanilla JavaScript Pomodoro timer as three files (`index.html`, `style.css`, and `app.js`). Keep durations and the storage key as constants at the top of `app.js`; keep one timer state object with mode, remaining seconds, end timestamp, running flag, and completed sessions. Compute displayed time from the end timestamp so timer accuracy is resilient to background-tab throttling. Define the SVG ring radius only in HTML and derive its circumference in JavaScript.

## Implementation steps

1. Create the static HTML shell and styles, including controls and an SVG progress ring.
2. Add rendering from the single state object.
3. Implement timestamp-based countdown and the reset behavior.
4. Derive and update the progress ring.
5. Add mode switching and completed-session tracking.
6. Persist and restore timer state in localStorage.
7. Add a Web Audio chime, enabling audio on the first Start click.
8. Harden corrupted storage, repeated Start clicks, and visibility changes.
9. Keep the tab title synchronized with the countdown while running.

## Decisions and considerations

- Finishing a phase does not automatically start the next phase; the next phase waits for the user to press Start.
- The browser tab title shows the countdown while the timer is running.
- Test each feature-sized step where feasible and validate the final three-file implementation.
