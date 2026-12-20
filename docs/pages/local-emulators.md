# Local Firebase emulators

Run the app against a local demo Auth and Firestore project without connecting to live Firebase. The normal development and deployment configuration is unchanged.

From the `tabletune` directory, run

```sh
docker compose -f compose.emulators.yml up --build -d
```

Open [the local app](http://localhost:5174). Sign in with `owner@tabletune.test` and `DemoTableTune!123`. The demo venue includes a dining room, tables, and an unassigned scheduled reservation. Open Restaurant floor to assign the reservation or create a booking.

The stack binds ports 5174, 8080 and 9099 to the local machine. Stop it with

```sh
docker compose -f compose.emulators.yml down
```

On a clean stop, Auth and Firestore export their data to the `emulator_data` Docker volume. The next start imports it and seeds any missing demo documents. The synthetic scheduled reservation starts in Waiting when first seeded. Existing demo documents are preserved. An abrupt shutdown can lose changes since the last export. The seed can be inspected with `docker compose -f compose.emulators.yml logs seed`. If a port is already in use, stop the process using it before starting this stack. The first build and emulator startup may download dependencies and the Firestore emulator.

To reset the demo, stop the stack with `docker compose -f compose.emulators.yml down -v`. This removes this stack's named volumes, including local demo data and its dependency and emulator caches.

The demo mode requires the Vite development server and a loopback browser address. Its Firebase project ID is fixed to `demo-tabletune`; Vite skips normal `.env` files in this mode and the seed refuses nonlocal emulator endpoints. Do not use the demo credentials for real accounts.
