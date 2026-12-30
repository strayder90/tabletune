#!/bin/sh
# One computer of the load test in the cloud. It costs money and needs a project of its own: see docs/performance/cloud-load-test.md.
set -eu

if [ "${PERF_CONTAINER:-}" != true ]; then
  cd "$(dirname "$0")/.."
  mkdir -p .performance
  PERF_COMMIT="$(git rev-parse --short HEAD)"
  export PERF_COMMIT
  exec docker compose -f compose.emulators.yml run --rm --build -e LOAD_PROJECT -e LOAD_CONFIRM -e LOAD_API_KEY -e LOAD_MACHINE \
    perf sh performance/cloud.sh
fi

# The same steps on every computer: ten of them make 100, 1,000 and 10,000 people of it.
: "${PERF_PEOPLE:=10,100,1000}" "${PERF_SECONDS:=600}"
PERF_RUN="$(date -u +%Y%m%dT%H%M%SZ)-cloud${LOAD_MACHINE:-0}"
PERF_PART=workday
PERF_MODE=cloud
export PERF_PEOPLE PERF_SECONDS PERF_RUN PERF_PART PERF_MODE PATH="$PWD/node_modules/.bin:$PATH"

# The app's own settings are not used here. This way they could only lead to the emulators, never to live data.
export VITE_USE_FIREBASE_EMULATORS=true

if [ -z "${LOAD_PROJECT:-}" ]; then echo 'LOAD_PROJECT is missing: the project made for load tests.' >&2; exit 2; fi
vitest run --config performance/vitest.config.ts performance/target.test.ts --reporter=dot
mkdir -p ".performance/$PERF_RUN"
broken=''
vitest run --config performance/vitest.config.ts workday.load || broken='workday'
PERF_BROKEN="$broken" node performance/report.ts "$PERF_RUN"
