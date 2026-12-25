#!/bin/sh
# Runs inside the emulators of the playwright-ui container: the visual UI, the last report, and links to both.
set -eu

UI_PORT=8123
REPORT_PORT=9323
REPORT=.playwright/report

serve_report() {
    # Playwright refuses to serve a report that does not exist yet.
    until [ -f "$REPORT/index.html" ]; do sleep 2; done
    exec node_modules/.bin/playwright show-report "$REPORT" --host 0.0.0.0 --port "$REPORT_PORT" >/dev/null
}

print_links() {
    until curl -s -o /dev/null "http://localhost:$UI_PORT"; do sleep 0.5; done
    if [ -f "$REPORT/index.html" ]; then
        note='results of the last full run in the terminal'
    else
        note='empty until the first full run in the terminal'
    fi
    printf '\n============================ PLAYWRIGHT IS READY ============================\n\n'
    printf '  Test UI  (run tests and watch every step)\n  http://localhost:%s\n  Keep it open in one tab only: a second tab can interrupt a run.\n\n' "$UI_PORT"
    printf '  Report   (%s)\n  http://localhost:%s\n\n' "$note" "$REPORT_PORT"
    printf '=============================================================================\n\n'
}

serve_report &
print_links &

# Playwright prints its address as 0.0.0.0, which a browser on Windows cannot open.
node --import ./scripts/playwright-ui-panel-port.mjs node_modules/.bin/playwright test --ui-host=0.0.0.0 --ui-port="$UI_PORT" --output=/tmp/results | grep --line-buffered -v '^Listening on'
