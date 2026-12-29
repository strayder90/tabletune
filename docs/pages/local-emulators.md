# Local Firebase emulators

Run the app against a local demo Auth and Firestore project without connecting to live Firebase. The normal development and deployment configuration is unchanged.

From the `tabletune` directory, run

```sh
docker compose -f compose.emulators.yml up --build -d
```

Open [the local app](http://localhost:5174). Sign in with `owner@tabletune.test` and `DemoTableTune!123`. The demo venue includes a dining room, tables, and an unassigned scheduled reservation. Open Restaurant floor to assign the reservation or create a booking.

`admin@tabletune.test` (same password) is the `super_admin` for [Administration](administration.md), seeded with five demo
customers, two requests and three support messages. Only the demo owner and the admin have logins.

The stack binds ports 5174, 8080 and 9099 to the local machine. Stop it with

```sh
docker compose -f compose.emulators.yml down
```

Each page load talks to Firestore through its own address, `page-<random id>.localhost:8080`. A browser allows six
connections per address over plain HTTP, and pages kept for the Back button and other open tabs each hold one. With one
shared address the seventh read never left the browser and the page kept loading forever. Chrome, Edge and Firefox
resolve such addresses to the local machine by themselves; Safari may not.

The emulator mounts `.config/firebase` read-only and reloads the local Firestore rules when they change.
After updating Compose from an older setup, recreate the emulator with the startup command above so it uses
the mount. A clean restart preserves the exported demo data. Check `docker compose -f compose.emulators.yml logs emulators`
for the rules reload message if an edit is still denied.

On a clean stop, Auth and Firestore export their data to the `emulator_data` Docker volume. The next start imports it and seeds any missing demo documents. A newly seeded demo venue has Day to day operations enabled and the synthetic scheduled reservation starts in Waiting. For an existing demo venue, enable Day to day operations in Venues > Edit to use the restaurant schedule when no event is active. The seed does not overwrite existing venue settings. Existing demo documents are preserved. An abrupt shutdown can lose changes since the last export. The seed can be inspected with `docker compose -f compose.emulators.yml logs seed`. If a port is already in use, stop the process using it before starting this stack. The first build and emulator startup may download dependencies and the Firestore emulator.

The [end-to-end tests](../guides/test-commands.md#end-to-end-tests) use the same Compose file but start their own emulators, so they never change the demo data.
The same goes for the [speed measurements](../performance/overview.md).

To reset the demo, stop the stack with `docker compose -f compose.emulators.yml down -v`. This removes this stack's named volumes, including local demo data and its dependency and emulator caches.

The demo mode requires the Vite development server and a loopback browser address. Its Firebase project ID is fixed to `demo-tabletune`; Vite skips normal `.env` files in this mode and the seed refuses nonlocal emulator endpoints. Do not use the demo credentials for real accounts.
