# Midnight Focus Planner

Daily planner with a priority alert, habit tracker, focus timer and quote reminders.

## Run it
Unzip, then open `index.html` in a browser. An internet connection is needed for Tailwind CSS and Google Fonts.

If notifications don't work when opened as a file, serve the folder instead:

    python -m http.server 8000

Then visit http://localhost:8000

## Structure
    index.html              page layout
    css/styles.css          scrollbar, timer ring and animation styles
    js/tailwind-config.js   colours and fonts
    js/app.js               application logic

## Notes
- Data is saved in your browser's localStorage, so it does not sync between devices.
- Scheduled alerts only fire while the page is open.
