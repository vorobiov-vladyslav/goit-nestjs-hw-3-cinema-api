# HW3 review and verification record

Date: 2026-12-12 (Europe/Kyiv session). Scope: stage 2 implementation of GoIT
NestJS HW3 — MongoDB/Mongoose cinema API in this repository only. No remote,
push, deploy, LMS submission, credential read or other repository change.

Baseline: exact reviewed HW2 commit `74f214f`, imported as local baseline
`80d6116`. The HW3 change is a local commit on top of that baseline.

## What was implemented

- Replaced the relational ORM stack with `MongooseModule.forRootAsync`; removed
  `src/database`, all relational entities, migrations and the old ORM/pg
  dependencies.
- Added `@Schema`/`@Prop` models for `films`, `halls`, `showings`, with nested
  `ShowingSeat`, `ShowingBooking` and booking-seat schemas. The `halls.name`
  unique index is created explicitly by seed and is present in MongoDB.
- Added a reusable ObjectId pipe and `@IsMongoId` DTO validation. Malformed ids
  are rejected before any database query; valid unknown route ids return 404.
  `GET /showings?filmId=<valid unknown>` remains a 200 empty page; malformed
  `filmId` is 400.
- Preserved HW2 success envelopes/statuses and HW3 overrides: showing responses
  omit `seats`/`bookings`; all ids are 24-hex strings; booking responses preserve
  request seat order and contain `id`, `showingId`, `seats`, `totalPrice`.
- Booking is one `updateOne` with `$elemMatch`/`$and`, `$set` with
  `arrayFilters`, and `$push`; `matchedCount === 0` becomes 409 with no partial
  write. Cancellation is one `updateOne` with `$set` + `$pull` and a stale-safe
  `target.bookingId` filter; `matchedCount === 0` becomes 404.
- `GET /showings` filters, counts, sorts (`startsAt`, `_id ASC`), skips and
  limits in MongoDB, and populates film/hall names. `GET /bookings` derives all
  nested bookings from showing documents.
- Idempotent `src/seed.ts`: stable fixture ObjectIds, `$setOnInsert`, explicit
  index sync, 2 films / 2 halls / 4 showings on different dates / 1 booking.
- `.env.example` contains only synthetic local defaults. `ConfigModule` rejects
  missing/invalid `MONGODB_URI` with only field names in the error.
- Swagger examples use ObjectId and document 400/404/409 responses; README is
  Ukrainian with exact commands and the bounded-document/atomicity tradeoff;
  `requests.http` runs top-to-bottom with response variables and every error.
- Tests were rewritten for real MongoDB, including acceptance and concurrency
  cases; no in-memory Mongo or mocked persistence is used.

## Environment and isolation

- Docker Compose project: `goit-nest-hw3-dsh-20261212` (top-level `name`).
- Official image: `mongo:8.0`; server reported `8.0.40`.
- Loopback-only port: `127.0.0.1:27123`; no existing/shared database used.
- Development database: `cinema_hw3`.
- Test database: `cinema_hw3_test`, guarded by `NODE_ENV=test`, loopback URI
  and `_test` suffix; dropped by the test cleanup and absent after the run.
- Runtime: Node `v25.9.0`, npm `11.12.1`, Docker `29.9.3`, Compose `5.5.1`.
- `@nestjs/mongoose@11.0.4`, `mongoose@9.13.4`, MongoDB driver `7.9.1`.
  The driver's Node `os` adapter is passed explicitly (`runtimeAdapters: { os }`)
  so Mongoose works under Jest's VM as well as in the normal Node process.
- Test suite timeout is 30 seconds because each test uses a real Dockerized
  MongoDB connection and index sync.

## Commands and actual results

```sh
npm ci
npm run build
npm run lint
npm run seed
npm run seed
NODE_ENV=test MONGODB_URI=mongodb://127.0.0.1:27123/cinema_hw3_test npm test
BASE_URL=http://localhost:3000 python3 scripts/smoke-test.py
```

- `npm ci`: exit 0, 697 packages installed from `package-lock.json`.
- `npm run build`: exit 0 (Nest build).
- `npm run lint`: exit 0 (ESLint over `src` and `test`).
- Seed: exit 0 twice. Fresh-DB counts after the first run were 2 films, 2 halls,
  4 showings and 1 booking; the second run left the same counts and documents.
  On the later, smoke-populated database, two more seed runs left counts
  unchanged at 8 films / 5 halls / 10 showings / 1 service booking, with the four
  stable seed showings still present and the seed booking still exactly one.
- `npm test`: **2 suites, 53 tests passed, 0 failed** in 8.8 s. The suite was
  run after a clean `npm ci`.
- Live API: `npm run start:prod` started from `dist/main`; smoke test result
  **107 passed, 0 failed** (all routes, statuses, error shapes and Swagger docs).
- Missing config: `MONGODB_URI='' PORT=3100 node dist/main` exited 1 with
  `Invalid configuration: MONGODB_URI`; the synthetic connection string and
  credentials were not printed.
- `npm audit --omit=dev`: **0 production vulnerabilities**. Full `npm audit`
  still reports 23 advisories in the dev/test tool tree (mostly ESLint/glob and
  one critical dev dependency); these are not runtime production dependencies.
- `docker compose ps`: Mongo container `healthy`; `mongosh` reported `8.0.40`.
- Final dev data after smoke runs: 8 films / 5 halls / 10 showings / 1 booking
  (the smoke script creates and cancels its own reservations).

## Acceptance coverage

| HW3 requirement | Proof in tests |
| --- | --- |
| Mongoose root connection, validated config, Compose | App boot, `npm test`, missing-URI startup check |
| `@Schema`/`@Prop`, required fields, unique hall name, nested schemas | Film/hall/showing API tests; unique-index test; nested docs inspected |
| Film/hall routes, statuses, populate | Film/hall tests; showing reads include `filmTitle`/`hallName` |
| DB pagination/filter/sort | `uses database filtering, pagination, both sort directions and _id tie-breaker` |
| Atomic booking, 409, 400 bounds/duplicates | Booking tests and 10-way concurrent test |
| Cancellation frees seats and removes record | Cancellation/rebooking and stale-id tests |
| Malformed id 400 vs unknown 404; string ids | Every route's malformed/unknown test; response id assertions |
| Swagger + README model choice | Swagger test and `/docs` smoke checks; README section |
| Seed repeatable, no damage | `seed` test with snapshot before/after and preserved booking |

Specific concurrency/invariant checks in the suite:

- 10 simultaneous requests for one seat: exactly one 201, nine 409; raw Mongo
  has exactly one booking and one tagged seat.
- Two simultaneous overlapping multi-seat requests: one complete 201 winner and
  one 409; no seat from the loser is left partially tagged.
- Two simultaneous non-overlapping requests: both 201; four distinct booked
  seats; duplicate cancellation is 204/404.
- Cancelling a booking then booking the same seat again, followed by a stale
  delete of the old booking id: 404, and the new booking's seat remains booked.
- Occupied booking request returns 409 with unchanged booking/tagged-seat
  counts.
- Seed twice leaves the full document snapshot and an unrelated existing
  booking unchanged.

## Decisions and gaps

- `_id ASC` is used as the tie-breaker for equal `startsAt` in both sort
  directions, preserving HW2's documented `id ASC` behavior while replacing the
  id type.
- `GET /bookings` and `GET /showings/:id/bookings` sort nested bookings by
  `createdAt` then `_id` in the service because there is no separate bookings
  collection; `GET /showings` filtering, count, sort and pagination are DB-side.
- Film/hall delete checks are service queries, per the assignment. They are not
  cross-document transactions; a concurrent showing creation between the check
  and delete is outside a single-document atomic guarantee.
- `requests.http` was reviewed and kept runnable but was not executed through a
  VS Code REST Client extension; equivalent route/error coverage ran through
  the Python smoke test and Jest suite.
- No GitHub repository, remote, deployment, zip or LMS action was performed.
- MongoDB volume was preserved; only this run's container/network were stopped
  after verification. No user data, shared service or existing database was
  touched.
