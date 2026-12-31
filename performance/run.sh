#!/bin/sh
# Runs the speed measurements in a container with emulators of its own. See docs/performance/overview.md.
set -eu
mode="${1:-verify}"

if [ "${PERF_CONTAINER:-}" != true ]; then
  # Started on a computer: go on inside the container, where nothing can reach a live service or the demo data.
  cd "$(dirname "$0")/.."
  mkdir -p .performance
  PERF_COMMIT="$(git rev-parse --short HEAD)$(git diff --quiet HEAD -- src || echo ' with changes in src')"
  export PERF_COMMIT
  exec docker compose -f compose.emulators.yml run --rm --build perf sh performance/run.sh "$mode" ${2:+"$2"}
fi

PERF_RUN="$(date -u +%Y%m%dT%H%M%SZ)-$mode"
only="${PERF_PARTS:-}"
case "${PERF_FIXTURE_PROFILE:-legacy}" in legacy|realistic) ;; *) echo 'PERF_FIXTURE_PROFILE is legacy or realistic' >&2; exit 2 ;; esac
if [ "$mode" = repeat ]; then
  # Does the parts of an earlier run again that broke off, or that PERF_PARTS names, and leaves the rest of its numbers as they are.
  PERF_RUN="${2:?Name the run, such as 20260101T120000Z-baseline}"
  mode="${PERF_RUN##*-}"
  # shellcheck disable=SC2086 -- one word per part
  only="$(node performance/repeat.ts "$PERF_RUN" $only)"
  if [ -z "$only" ]; then echo 'Every part of this run ran to its end.'; exit 0; fi
  export PERF_REPEATED="$only"
fi

case "$mode" in
  baseline) parts='bundle queries customers pages reports live load team workday admins busy platform'; sizes='S M L XL' ;;
  verify) parts='bundle queries customers pages reports live load team workday admins busy platform'; sizes='S L'; : "${PERF_ORGS:=100,2000}" ;;
  desktop|mobile) parts='pages'; sizes='S L' ;;
  firestore) parts='queries customers'; sizes='S M L XL' ;;
  customers) parts='customers'; sizes='' ;;
  scale) parts='team busy platform'; sizes='' ;;
  workday) parts='workday admins'; sizes='' ;;
  load) parts='live load'; sizes='' ;;
  reports) parts='reports'; sizes='' ;;
  bundle) parts='bundle'; sizes='' ;;
  slow) parts='slow'; sizes='L XL' ;;
  *) echo "Unknown benchmark: $mode" >&2; exit 2 ;;
esac
sizes="$(echo "${PERF_SIZES:-$sizes}" | tr ',' ' ')"
profiles='desktop mobile'
case "$mode" in desktop|mobile) profiles="$mode" ;; esac

# TableTune is planned for 2,000 customers.
customers="$(echo "${PERF_ORGS:-100,500,1000,2000}" | tr ',' ' ')"
export PERF_MODE="$mode" VITE_USE_FIREBASE_EMULATORS=true PATH="$PWD/node_modules/.bin:$PATH"
export PERF_RUN
out=".performance/$PERF_RUN"
mkdir -p "$out"
broken=''

# Every part gets empty emulators, so no part is slowed down by what another one left behind.
with_emulators() {
  if [ -n "$only" ]; then case " $only " in *" $1 "*) ;; *) return 0 ;; esac; fi
  PERF_PART="$1"
  export PERF_PART
  shift
  echo "== $PERF_PART"
  firebase emulators:exec --config firebase.emulators.json --project demo-tabletune --only auth,firestore "$*" > "$out/$PERF_PART.log" 2>&1 \
    || { broken="$broken $PERF_PART"; tail -40 "$out/$PERF_PART.log"; }
}
browser() { with_emulators "$1" playwright test -c performance/playwright.config.ts "$2"; }
no_browser() { with_emulators "$1" vitest run --config performance/vitest.config.ts "$2"; }
wants() { case " $parts " in *" $1 "*) return 0 ;; *) return 1 ;; esac; }

# Nothing is measured yet, so these may share the processor.
tsc -p performance & check=$!
vitest run --config performance/vitest.config.ts performance/metrics.test.ts performance/target.test.ts performance/realistic.test.ts --reporter=dot & unit=$!
app=''
if wants pages || wants slow || wants reports || wants customers || wants live || wants busy || wants platform; then
  NODE_ENV=production vite build --config performance/vite.config.ts --mode production --logLevel error --outDir node_modules/.cache/perf-app & app=$!
fi
if wants bundle && [ -z "$only" ]; then
  NODE_ENV=production vite build --mode production --manifest --logLevel error --outDir node_modules/.cache/perf-prod
fi
wait "$check"
wait "$unit"
if [ -n "$app" ]; then wait "$app"; fi

if wants bundle && [ -z "$only" ]; then node performance/bundle.ts; fi
if wants queries; then for size in $sizes; do PERF_SIZE=$size no_browser "queries-$size" queries.load; done; fi
if wants customers; then
  for count in $customers; do PERF_ORGS=$count browser "customers-$count" customers.spec; done
fi
if wants pages; then
  wanted="${PERF_SAMPLES:-}"
  for size in $sizes; do
    # A page of the largest size takes up to half a minute, so five times has to do. Such a row has no p95.
    PERF_SAMPLES="$wanted"
    if [ "$size" = XL ]; then PERF_SAMPLES="${wanted:-5}"; fi
    export PERF_SAMPLES
    for profile in $profiles; do
      # A page that is left while it still reads goes on in the emulator, and would slow down everything that is saved later.
      PERF_SIZE=$size PERF_PROFILE=$profile browser "$profile-$size" 'pages.spec --grep-invert actions'
      # On a phone the lists of the largest size do not even open within the time limit.
      if [ "$profile-$size" != mobile-XL ]; then PERF_SIZE=$size PERF_PROFILE=$profile browser "$profile-$size-actions" 'pages.spec --grep actions'; fi
    done
  done
  export PERF_SAMPLES="$wanted"
fi
if wants reports; then for profile in $profiles; do PERF_PROFILE=$profile browser "reports-$profile" reports.spec; done; fi
if wants live; then browser live live.spec; fi
if wants load; then no_browser load contention.load; fi
if wants team; then no_browser team team.load; fi
if wants workday; then for part in workday workday-saving; do no_browser "$part" workday.load; done; fi
if wants admins; then no_browser admins administration.load; fi
if wants busy; then browser busy busy.spec; fi
if wants platform; then
  PERF_ORGS=0 browser platform-alone platform.spec
  PERF_ORGS="${customers##* }" browser platform platform.spec
fi

if wants slow; then
  for size in $sizes; do PERF_SIZE=$size browser "slow-$size" slow.spec; done
  # What people end up looking at, not times to compare, so it is no part of the report.
  printf '| Size | Connection | What somebody does | What they see in the end |\n|---|---|---|---|\n' > "$out/slow.md"
  grep -h '^| ' "$out"/slow-*.log >> "$out/slow.md"
  cat "$out/slow.md"
  [ -z "$broken" ]
  exit
fi

PERF_BROKEN="$broken" node performance/report.ts "$PERF_RUN"
