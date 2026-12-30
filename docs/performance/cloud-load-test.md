# Load test in the cloud: 10,000 people at work

**Prepared, not started and not approved.** One computer cannot show whether Firebase carries 10,000 people at once: the emulator gives up long before
that. This is everything needed to find out in a project of its own. The decision and the bill are the owner's.

## What it does

`npm run perf:cloud` is the same test that runs locally as `npm run perf:workday`, against a real Firebase project. Simulated people log in with a
password, keep the lists open that the app keeps open, and work: a booking, a table, a changed number of guests, check in, leave. They use the services of the app and
its security rules, without a browser. Half of the organizations are restaurants, half are clubs with 300 bookings for tonight.

Ten computers do the same steps at the same time, each with organizations of its own:

| Step | People on each computer | Together | Changes a second | Updates to colleagues a second |
|---|---|---|---|---|
| 1 | 10 | 100 | 20 (more than in reality, to have enough to measure) | about 200 |
| 2 | 100 | 1,000 | 20 | about 320 |
| 3 | 1,000 | 10,000 | 33 | about 530 |

Each step takes 10 minutes of work, plus the time to fill the database and to log in. After every step all people lose the connection and come back in the same moment.

## It cannot reach live data

`performance/target.ts` decides which database is used, and `target.test.ts` proves it before every run:

- Only a project whose name starts with `tabletune-load-` is let through. `tabletuneio` is refused.
- The name has to be given twice, in `LOAD_PROJECT` and `LOAD_CONFIRM`.
- Before anybody logs in, Google is asked which project the API key belongs to. The key of the live app is refused.
- There is no key file. The computers in the cloud have an identity of their own, which only that project knows.

## What it costs

An **estimate**. Prices of [Firestore](https://cloud.google.com/firestore/pricing) looked up on 30 December 2026: 0.03 dollars for 100,000 reads, 0.09 for 100,000
writes. The page did not say for which region they are; others can cost twice as much. The price of the computers is from memory, so look it up.

| For one run up to 10,000 people | Amount | About |
|---|---|---|
| Reads: opening the lists, updates, coming back online, security rules, the check at the end | up to 8 million | 2.50 dollars |
| Writes: test data and changes | 0.2 million | 0.20 dollars |
| 10 computers with 4 processors and 16 GB, 2 hours | 20 hours | 3 dollars |
| **Together** | | **6 dollars, at most 15** |

Expect two or three runs until everything is set right. **Proposed budget: 50 dollars, with alerts at 10, 25 and 50.** A budget only sends alerts and
[does not stop the spending](https://docs.cloud.google.com/billing/docs/how-to/budgets). What does stop it: deleting the project, the last step below.

## Steps for the owner

1. Create a new Firebase project called `tabletune-load-` and a few letters or numbers of your choice, on the Blaze plan. Never use `tabletuneio`.
2. Set the budget and its alerts in Google Cloud under Billing, Budgets & alerts, for this project only.
3. Create the Firestore database in the region of the live one, and turn on login with email and password.
4. Deploy rules and indexes to the **test** project, and wait until the indexes are built:

   ```bash
   npx firebase deploy --only firestore --project tabletune-load-YOURS
   ```

5. Create 10 virtual machines in the same region and project, with Docker and this repository. Their service account needs the roles "Cloud Datastore User" and
   "Firebase Authentication Admin".
6. Start one machine alone with few people, as a trial. The API key is the web API key in the settings of the test project:

   ```bash
   LOAD_PROJECT=tabletune-load-YOURS LOAD_CONFIRM=tabletune-load-YOURS LOAD_API_KEY=KEY LOAD_MACHINE=0 PERF_PEOPLE=10 PERF_SECONDS=60 npm run perf:cloud
   ```

7. Start all ten together, with `LOAD_MACHINE` from 0 to 9 and without `PERF_PEOPLE` and `PERF_SECONDS`. A second run needs an empty database, or other machine numbers.
8. Copy the folder `.performance/` of every machine, and compare the reads with the page "Usage" of Firestore.
9. Delete the project.

## When it has passed

| What | Passed when |
|---|---|
| Lost, doubled, seen by strangers | 0 |
| Failed or not seen, not logged in, not back online | under 1 of 100 |
| Save, and a colleague sees it | 95 of 100 under 500 ms. Seen from the same region: add the way to the restaurant |

The test stops by itself at the first step where more than 5 of 100 fail. Repair that, and repeat the step.

## 25,000 and 50,000 people

The same test with more computers. Not planned, only thought through:

| People | Computers | Changes a second | Updates a second | Reads for one run |
|---|---|---|---|---|
| 10,000 | 10 | 33 | 530 | up to 8 million |
| 25,000 | 25 | 83 | 1,330 | up to 20 million |
| 50,000 | 50 | 167 | 2,670 | up to 40 million |

**One known limit lies on that way.** All customers share one collection of reservations, and every booking carries the time it was made and the time of its last change. Firestore allows
[500 writes a second](https://firebase.google.com/docs/firestore/best-practices) to a collection with such an ever-growing field in an index. On a very busy evening, with a
change a minute for everybody, 10,000 people make 167 a second and 30,000 reach the limit. The remedy is small and needs no new code: no index of their own for the two time fields, which no query of the app uses alone. Not needed for 2,000 organizations.

## Not covered

- Logging in is limited by Firebase and not only by speed. The [limits](https://firebase.google.com/docs/auth/limits) name 180,000 requests a minute for a project, far above what this test needs, but no
  number for logins with a password.
- Browsers. They are measured on one computer with `npm run perf:baseline`.
- A real restaurant's connection.
