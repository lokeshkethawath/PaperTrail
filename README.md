# PaperTrail order tracking

A small order-tracking app for the PaperTrail operations team, built for the Globeia engineering internship take-home task.

**Live demo: https://papertrail-g4wy.onrender.com** (free hosting: the first visit can take about a minute to wake up).

- **Orders** (`/`): every order with its stage, due date and late / at-risk status, filterable by stage and by late or at risk. Data problems are flagged next to the order.
- **Order page** (`/orders/PT-1001`): details, the moves the rules allow (next stage, put on hold, take off hold, add a missing hold reason) and the full history of who changed what, and when.
- **Today's picks** (`/today`): the Part 2 answer, "which 10 should I work on?"
- **Customer status page** (`/status`): a customer enters their reference and email and sees where their order is, in plain words.
  - **Rate limited:** 10 lookups a minute per IP address; the 11th gets `429 Too Many Requests`. You won't see this in normal use (it isn't in the video), but you can try it:
    ```bash
    for i in $(seq 1 11); do curl -s -o /dev/null -w "%{http_code} " -X POST localhost:3000/api/status \
      -H "Content-Type: application/json" -d '{"reference":"PT-1003","email":"wrong@example.com"}'; done
    # 404 404 404 404 404 404 404 404 404 404 429
    ```

Stack: **Next.js 15 (App Router) + TypeScript + Prisma + SQLite**, tests with **Vitest**.

## Run it

Needs Node 20 or later.

```bash
npm install     # installs packages and generates the Prisma client
npm test        # 57 tests (unit + integration against a throwaway test database)
npm run dev     # creates and seeds the SQLite database, then serves http://localhost:3000
```

- **Today is Monday 11 January 2027.** To change it, edit `DEFAULT_TODAY` in [`src/lib/config.ts`](src/lib/config.ts), or run `APP_TODAY=2027-01-15 npm run dev`.
- `npm run dev` seeds only an empty database, so your changes survive restarts. Run `npm run db:reset` to reload the sample data.
- `npm run typecheck` runs the TypeScript compiler.
- Customer page logins you can try: `PT-1003` with `mei.tanaka@example.com` (in any case), or `PT-1004` with `lucas.pereira@example.com` (on hold).

## Hosted version

**Live demo: https://papertrail-g4wy.onrender.com** (customer page: [/status](https://papertrail-g4wy.onrender.com/status))

Hosted on Render's free plan from [`render.yaml`](render.yaml): Render → **New → Blueprint** → pick this repo. Two things to know:
- The free server **sleeps after 15 idle minutes**, so the first visit can take about a minute to wake it.
- The SQLite file sits on the server's temporary disk, so **the demo data resets to the 12 sample orders whenever the server restarts**. That's fine for a demo. A real deployment would use Postgres; with Prisma that's mostly a change to the datasource line.

## How the code is organised

```
src/lib/domain/     pure business rules, no database: easy to read and test
  dates.ts          working-day maths on "YYYY-MM-DD" strings (UTC, so time zones can't shift a day)
  sla.ts            due date, late / at risk
  transitions.ts    every rule about moving an order (one function: applyAction)
  customer.ts       what a customer may see, in their words
  priority.ts       Part 2 ranking
src/lib/import.ts   cleans orders.json (fix, refuse or flag) before it reaches the database
src/lib/orders.ts   service layer: the only code that reads or writes orders
src/app/api/...     thin HTTP handlers: validate input with zod, call the service, map errors to status codes
src/app/(ops)/...   staff pages (server components) with their own sidebar layout
src/app/status/     the customer page, with its own public-facing look
src/components/     shared UI; the few client components (forms, filters, nav) live here
tests/              unit tests for the rules, integration tests through the service layer
```

The server enforces the rules no matter who calls it. `POST /api/orders/:ref/actions` checks the body shape (zod), then `applyAction` checks the rules, then the write runs in a transaction. Broken rules return `422`, a malformed body `400`, an unknown order `404`, and a change made from an out-of-date screen `409`.

```bash
curl -X POST localhost:3000/api/orders/PT-1005/actions -H "Content-Type: application/json" \
  -d '{"actor":"me","action":{"type":"ADVANCE"}}'
# 422 {"error":"This order is already delivered.","code":"ALREADY_DELIVERED"}
```

## Choices where the rules or data were unclear

**Dates and deadlines**
1. **Due date** = received date + the service's target in working days, where day 1 is the first working day after receipt. **PT-1006 was received on a Saturday**, so its day 1 is Monday. Public holidays are ignored, as the task says, so 25 Dec and 1 Jan count as working days.
2. **At risk** means due today, or on one of the next 2 working days (on Monday 11 Jan that is 11, 12 or 13 Jan). **Late** means the due date is before today. A **delivered** order is never late or at risk, even when it was delivered after its due date (PT-1005).
3. **A hold does not stop the clock.** The target is our promise to the customer, and the sample data has no hold history to work out paused time from. If holds paused the clock, PT-1009 (on hold since 29 Dec with no reason) would never show as late, even though it is the order most in need of attention. I'd ask the operations team whether holds caused by the customer should pause it.
4. **The customer's `neededBy` date** doesn't change late / at risk, because the task defines those by the due date. When it falls before our due date (PT-1007, PT-1008, PT-1011) the order gets a "Needed by …" flag, and Part 2 ranks by it.

**Data problems in `orders.json`.** The rule I followed: fix obvious formatting, refuse data that makes no sense, and flag anything that needs a human decision. `npm run dev` prints every note.

5. **`"Mei.Tanaka@Example.com "`**: emails are trimmed and lower-cased on import and in the customer lookup.
6. **PT-1007 / PT-1008**: same customer, email, service and dates, so probably a duplicate. **Both kept and flagged**, not deleted. They could be two real orders, and the five-stage rules have no "cancelled" state, so the app shouldn't guess. Merging or cancelling would be a team action (see "Unfinished").
7. **PT-1009 is on hold with no reason.** New holds need one, so the server rejects blank or whitespace-only reasons and anything over 500 characters. For imported data I kept the order, flagged it "Hold reason missing", and added an **"Add hold reason"** action, which is recorded in the history. Rejecting the row would have lost a real order.
8. Rows that would make no sense are refused at import: an unknown service or stage, an impossible date, a duplicate reference, or an on-hold order without `heldFrom` (we wouldn't know where to send it back).

**Behaviour**
9. **Moves go forward one stage at a time only.** There is no "go back", because the task doesn't define one; a correction or undo is listed under "Unfinished".
10. **`stageSince`** resets to today whenever the stage changes, including going on hold and coming off it. Editing a hold reason doesn't reset it.
11. **History timestamps** use the configured "today" plus the real time of day. With the real clock, changes would be stamped December 2026, before most orders arrived. Each imported order gets an "Imported" history entry, because we don't know what happened to it before.
12. **Who made a change** is a typed name, remembered in the browser, as the task allows. It is not authentication: anyone can type any name.
13. **Two people editing at once.** Each order has a `version` number. If someone else changed the order after your screen loaded, your change is refused with a "reload" message instead of being applied twice.

**Customer status page: what customers don't see**
14. **Both the reference and the email must match.** A wrong email and an unknown reference get the same message, so the page can't be used to check whether a reference exists or whose email it belongs to. Lookups use POST, so the email never appears in a URL or a log.
15. The page hides the **internal hold reason** (written for colleagues; it may be blunt or name third parties), **staff names and history**, the **"late" / "at risk" labels**, the full email address and the surname. A paused order says it's paused and that we'll email the customer.
16. **A target date is shown only while the order is on track.** A late order gets an apology instead of a date that has already passed.
17. References are accepted as `PT-1001`, `pt-1001 ` or just `1001`.
18. **Rate limiting:** each IP address gets 10 lookups a minute. The 11th returns `429` with a `Retry-After` header, so nobody can try reference and email pairs at speed. The limit is per IP rather than per order, because a per-order lock would let an attacker lock a real customer out of their own order. The counts live in memory, which is fine for one server ([`src/lib/rate-limit.ts`](src/lib/rate-limit.ts)); with several servers they would move to Redis.

## Part 2: "Which 10 should I pick?"

The **Today's picks** page (`/today`, with `?n=` to change the number) ranks every open order and draws a line after the 10th. The logic is in [`src/lib/domain/priority.ts`](src/lib/domain/priority.ts).

**How it picks.** For each open order I take the earlier of two promises: our due date, or the date the customer needs it. I sort by working days left until that date (overdue counts as negative). Ties go to orders with more steps still to do, which have less room to recover, then to the oldest order. Each row says why it was picked and suggests the next step. It is a plain sort rather than a weighted score, so she can check any pick in her head.

**Where it picks badly.** It treats every order as equal effort and assumes she can move it forward. On the sample data it spends two of her ten slots on PT-1007 and PT-1008, which are probably the same order. It also ranks orders waiting on the issuing authority highly, even when a chase email is all she can do. A hopelessly late order can push out one that could still be saved.

**What I'd ask her.** What does "working on" an order mean: one step, or finishing it? Which stages can she actually speed up? Are some delays, like a customer's visa date, worse than others?

## The tool that was new to me

**Prisma** (ORM and schema tool). I hadn't used it before. I learned it by building this project: Claude helped me understand first schema and queries, and I worked through what each part does using the Prisma docs and the errors I hit along the way.

What I now understand:
- **The schema is the source of truth.** `prisma/schema.prisma` describes the tables, and `prisma generate` builds a fully typed client from it. Rename a column there and TypeScript immediately shows every place that breaks.
- **`prisma db push` versus `prisma migrate`.** `db push` syncs the database to the schema directly, which suits a prototype with a local SQLite file. A real product would use `migrate` to keep a history of schema changes.
- **Transactions and optimistic locking.** `prisma.$transaction` wraps the read, the rule check, the update and the history entry, so either all of it happens or none of it does. `updateMany({ where: { id, version } })` updates only if nobody else changed the row, and returns `count: 0` otherwise, which becomes a 409.

**One thing that confused me:** the SQLite path in `DATABASE_URL="file:./dev.db"` is relative to `prisma/schema.prisma`, **not** to the project root. The database files end up in `prisma/dev.db` and `prisma/test.db`, which surprised me when I went looking for them. Related: SQLite in Prisma has no enum columns the way Postgres does, so `stage` and `service` are plain strings, and the allowed values are checked in TypeScript (`src/lib/domain/types.ts`).

## How I used AI

I used Claude (Claude Code) heavily. It read the task, proposed the design (pure domain rules, a service layer, thin API routes) and wrote most of the code, tests and this README draft.

**What I checked:**
- Every due date in the tests against a calendar by hand (for example, PT-1001 received Thu 24 Dec → due Thu 7 Jan)
- That the late and at-risk lists match the definitions
- Bad requests sent straight to the API with curl (skipping a stage, a blank hold reason, a stale version, a missing name)
- That the customer page never shows the hold reason

**What it got wrong or I changed:**
- The first test setup reset the test database with `prisma db push --force-reset`. Prisma refuses to run that command when an AI agent runs it. We replaced it with deleting the throwaway `test.db` file and creating a fresh one, which is also simpler.
- The seed script first used `require.main === module` to decide whether to run, which breaks when the tests import it. The seed function moved into `src/lib/seed.ts`.
- npm 11 skipped Prisma's and esbuild's install scripts by default, so a fresh clone wouldn't have run. They are approved in `package.json` under `allowScripts`.

## Unfinished and what I'd do next

- **Corrections:** undo a mistaken move, cancel an order, merge duplicates (PT-1007 / PT-1008). Each should be recorded in the history.
- **Real logins** for the operations team instead of a typed name.
- Move the rate-limit counts to **Redis**, so the limit still holds when the app runs on several servers.
- **Customer emails** on stage changes, so customers don't need to ask where their order is.
- A **public-holiday calendar** and an option for holds to pause the clock, once the team decides how holds should work.
- Part 2: let her mark orders as "blocked / waiting on someone else" so they drop out of the picks, and learn typical time per stage from the history.
- Postgres for the hosted version, so data survives restarts (the demo resets on restart), and pagination when there are thousands of orders.

**Time spent:** about 3 hours in one day, less than the suggested 5–6. Most of the code was written with Claude Code, and my time went into understanding the task, checking the rules and results, and reviewing the code.
