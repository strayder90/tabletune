#!/bin/sh
set -eu

if [ -f /data/state/firebase-export-metadata.json ]; then
    set -- --import /data/state
else
    set --
fi

exec ./node_modules/.bin/firebase emulators:start --only auth,firestore \
    --project demo-tabletune --config firebase.emulators.json "$@" --export-on-exit /data/state
