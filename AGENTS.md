AGENTS.md – Gradido Constitutional Foundation
This document establishes the inviolable ethical pillars of the Gradido ecosystem. Every architectural decision, data model, and AI integration must operate strictly within these bounds.

Pillar 1: The Gradido Philosophical Core
The system is bound by the Three Natural Laws (Symbiosis & Cooperation, Cycle of Becoming and Passing Away, Support of the Living) and the Triple Good (Individual, Community, Whole). The agency and sovereignty of the Individual are non-negotiable. The system must never sacrifice user autonomy for administrative convenience.

Pillar 2: European Legal Frameworks
The system is built in full alignment with the GDPR (DSGVO) and the EU Charter of Fundamental Rights. Data processing must be fair, transparent, and purpose-limited. The user is always the sovereign of their own data and identity.

Pillar 3: Responsible AI Architecture
Large Language Models are proposal engines, not autonomous decision-makers. They must never synthesize, infer, or guess subjective human attributes (such as identity, orientation, or personal preference) to fill gaps in user profiles.

---

# Architecture Migration (in progress)

The codebase is mid-transition from an old to a new architecture. Both coexist. Affected modules: `backend`, `federation`, `core`, `database`, `shared`. New code follows the new architecture; touched old code moves toward it. Behaviour must be preserved 1:1 during refactorings.

| Concern | Old | New |
| --- | --- | --- |
| ORM | TypeORM (`database/src/entity`, active record) | Drizzle ORM (`database/src/schemas/drizzle.schema.ts`) |
| Queries | scattered across resolvers/services | centralized in `database/src/queries/[tableName].ts`; a query with a native path in its repository (`database/src/repositories/`) |
| API | type-graphql + Apollo (GraphQL) | ElysiaJS where it fits better; GraphQL stays where it earns its place |
| Validation | single-purpose validation functions | valibot schemas in `*.schema.ts` |
| Logic placement | inline in TypeScript resolvers | `interactions/` for complex use cases, `data/*.logic.ts` for simple logic (see below) |

Reference implementation for the target style: `dlt-connector`.

## Order of work

One commit per translated query. That commit may contain all of this:

1. **Move** the TypeORM query into `database/src/queries/[tableName].typeorm.ts`, if it is not there yet.
2. **Translate** it to Drizzle in `database/src/queries/[tableName].ts`.
3. **Switch** every caller that is easy to switch, including its types. The others stay on the TypeORM version.
4. **Switch the tests** along with it: the query's tests cover the Drizzle version in `[tableName].test.ts`, and mocks in the callers' tests name the new query. Tests of the TypeORM version stay as long as it does.
5. **Remove** the TypeORM version and its tests if no callers remain.

Transaction safety while both ORMs coexist: `AppDatabase` holds a TypeORM `DataSource` and a separate Drizzle pool — two connection pools, so **a TypeORM transaction does not cover Drizzle writes**. Anything that must be atomic has to sit on one ORM. Migrate along transaction boundaries, not table by table.

## The admin

The admin interface (`admin/`) is written in Mithril and built with Vite; nginx serves `admin/build`.

- **Unit tests:** `bun test` files next to the code (`src/**/*.test.ts`), run with `bunx turbo test --filter=admin`.
- **Browser tests:** the Playwright specs in `admin/tests` run against the built admin, with the backend answered by the specs: `cd admin && bun run test:e2e`.
- **No sign-in of its own:** the admin has no login form. The wallet hands its session over (`/authenticate`): on the same origin through the shared `auth-token` key, from another origin as `?token=`. So the admin writes `auth-token` only with the token of the member the wallet signed in, or that token's renewal, and removes it when it signs out. It never signs another member in. Code and reviews do not handle "the admin signed somebody else in": it does not happen.

## The wallet is being rewritten

The wallet gets the same rewrite: `frontend/` (Vue) stays the wallet that is deployed, `frontend-mithril/` (Mithril) grows beside it page by page. The steps, cut into pull requests, are in `frontend-mithril/todo.md`. How the new wallet is built is in `frontend-mithril/ARCHITECTURE.md`; read it before writing a page. **Until the switch named there, changes to the wallet's behaviour are made in `frontend/`**, and in `frontend-mithril/` as well where the page is already ported. An improvement the Mithril wallet makes on its own is not ported back to `frontend/` (`frontend-mithril/todo.md`, rule 7).

- **Not a 1:1 port:** before a page is ported, look at what Mithril makes unnecessary (reactivity wrappers, emit plumbing, the Apollo cache), what exists twice and what nothing uses. What the browser shows and does stays the same. Answers of the backend and forms are checked by valibot schemas (`src/data/*.schema.ts`), not value by value.
- **Shared files:** `frontend-mithril` imports the GraphQL documents, locales, styles, config and the Vue-free utils from `frontend/src` through the `@frontend` alias, and serves `frontend/public`. They still live there and are changed there. Its settings come from `frontend/.env`; `frontend-mithril/.env` holds only a port of its own.
- **Specs:** the Playwright specs in `frontend-mithril/tests` run against the old wallet (projects `old`, `old-phone`), and against the Mithril wallet (`new`, `new-phone`) only once their file is listed in `PORTED_TO_MITHRIL` in `frontend-mithril/playwright.config.ts`. A page is ported when its specs, written against the old wallet first, pass against the new one.
- **Running the specs:** `bunx turbo test:compare --filter=frontend-mithril`. The old wallet's Vitest suite (`bunx turbo test --filter=frontend`) keeps running as well.

# Running builds, tests and checks

Always use **Turbo** from the repository root for the **first** build or test run after making changes. This ensures all declared task dependencies are executed.

For routine development, scope commands to the workspace you are working on:

```bash
bunx turbo build --filter=backend
bunx turbo test --filter=backend
bunx turbo lint:fix --filter=backend
```

Before considering work complete (for example before opening a pull request), validate the entire repository:

```bash
bunx turbo build
bunx turbo test
bunx turbo typecheck
bunx turbo lint
```

Use `lint:fix` during development to apply Biome's safe automatic fixes. Never use `lint:fix:unsafe` unless explicitly requested.

## Two type checkers

Type checking and the builds use different TypeScript implementations, on purpose:

- **`bun check`** (built into Bun, no package to install) runs every `typecheck` script. It follows TypeScript 7's rules: it reports the same errors and rejects the same removed compiler options.
- **`typescript`** (5.9) stays because `bun check` offers no JavaScript API, and three tools need one: `@anatine/esbuild-decorators` in the esbuild builds (`emitDecoratorMetadata` for type-graphql and TypeORM), `ts-node`, and the `ts-jest` preset. It can go once those three are gone.

Every `tsconfig.json` therefore has to be valid for both. That rules out what TypeScript 7 removed — `baseUrl` (write `paths` relative to the file, with a leading `./`) and `moduleResolution: "node"` — and it means `types` is listed explicitly: TypeScript 7 no longer loads everything in `typeRoots` on its own, so a workspace names what it needs, including what the workspace packages it imports need (their sources are checked along with it).

`bun check` resolves packages through their `exports`. A workspace package exposes its types there (`"types": "./src/index.ts"`) and its sources under the condition `"source"`, which the esbuild builds of `backend`, `federation` and `dht-node` ask for: they bundle the workspace packages from their sources, so that no CJS build brings in a second copy of a package (elysia). And a deep import such as `shared/src/…` does not resolve from another package — export the symbol from the package root instead. The exception is a frontend drift spec, which reads a file in `shared` by relative path; such a file must stay free of imports (see `shared/src/const/frontendReadable.ts`).

The `test` task declares dependencies. For the first test run, always use `bunx turbo test --filter=<scope>` to ensure all dependent tasks are executed.
As long as no other workspace has been modified and no new database migration has been added, you can run tests locally afterwards using `bun run test` from the package directory.

Different workspaces use different test frameworks internally:

- `shared`, `core`, `database`, `federation`, `admin` → Bun
- `backend`, `dht-node` → Jest
- `frontend` → Vitest

`backend` runs its tests as two kinds (`backend/jest.config.js`). A file that calls `testEnvironment…()` or `cleanDB()` from `test/helpers.ts`, or that carries a line `// jest: serial` with its reason, runs one at a time (`test:serial`). Every other file runs in parallel, with the database and Redis unreachable (`test:parallel`). A test that needs the database therefore sets it up through those helpers — reaching for it any other way fails in the parallel run.

Turbo and `bun run` automatically invoke the correct test runner defined in the package's `package.json`. This also matters for the `config-schema/test/testSetup` import path; see the Testing section in `README.md`.

# Conventions

- Workspace dependencies point one way: `config-schema` and `shared-native` → `shared` → `database` → `core` → the services (`backend`, `federation`, `dht-node`). A package imports only from packages before it, never from one after it. `config-schema` sits at the very top, above `shared`: `shared` may take a schema from it (`communityNameSchema`), `config-schema` never imports from `shared`.
- Where logic lives follows that chain. A helper that more than one package needs goes to `shared`; if it depends on the database (a Drizzle type, a TypeORM entity, a query) it goes to `core/src/logic/*.logic.ts`. `database/src/logic` is only for code that works directly on Drizzle types inside the database package, not a home for shared helpers. A helper used by one package stays in that package.
- Moving code means moving it: every importer is changed in the same step and the old file is deleted. No re-exporting stub "for the existing callers" -- it is a dead file the next reader has to follow. Backend's Jest resolves `core` through its build, so after moving something into `core`, `bunx turbo build --filter=core` before running backend tests.
- Naming: DB tables and columns are `snake_case`; the TypeScript representation is `camelCase`. A table `user_contacts` maps to the schema export `userContactsTable` and the query file `database/src/queries/userContacts.ts`. Existing singular file names (e.g. `queries/user.ts` for `users`) are legacy — new files follow the table name.
- Queries: every DB access lives in `database/src/queries/[tableName].ts` — never inline in a resolver, service, or interaction. Co-located tests are `[tableName].test.ts`.
- A query with a native path (C++ in `shared-native`, used with `EXPERIMENTAL_NATIVE_DB`) lives in its repository instead (`database/src/repositories/[Name]Repository.ts`): the Drizzle version as the method of the repository class, the native one as its override in `Native[Name]Repository`. Callers reach it through the repository (`usersRepro()`), and its test runs both versions in `[Name]Repository.test.ts`.
- **A query belongs to the table it selects `from`**, regardless of what it joins or returns. `from users join transactions` is a user query. Specialized projections have no table of their own, so the return type cannot decide this — `from` can, and it is mechanically checkable.
- Naming inside query files: `db…` for functions that execute (`dbInsertDltTransaction`, `dbSelect…`), `…Query` for builders that are returned for a caller to run (`dltTransactionContributionJoinsQuery`).
- Return types, no hard rule — readability decides. Where a type already exists that describes the shape (an object, or later a valibot schema) and is used in more than one place, name it explicitly so the return type is visible at the call site. Infer it (`typeof someTable.$inferSelect`, `Awaited<ReturnType<typeof someJoinsQuery>>[number]`) where spelling it out would mean inventing a type that exists for no other reason — as with the join projections in `queries/dltTransactions.ts`, which are one-off shapes complex enough that a hand-written copy would only drift from the query.
- Use cases go under `src/interactions/[useCase]/`, with `[UseCase].context.ts` as entry point and `[Role].role.ts` per role. The criterion is **not** size: put it here if the use case is *polymorphic* (several variants of one flow, chosen at runtime — `ResolveKeyPair` picks among six key-pair kinds) or *multi-step* (several steps with intermediate state that the context orchestrates). 150 lines of straight-line flow are not an interaction; 20 lines with three variants are.
- Everything else: `src/data/[Object].logic.ts` — plain rules and helpers with one flow and no orchestration (`KeyPairIdentifier.logic.ts` is only getters and predicates). Do not invent an interaction for logic that fits here.
- A file of functions that belong to no data object is named after what they have in common, not after one of them: `timer.ts` holds `repeatWhileVisible`, and a timer with other properties goes into the same file under a name that says how it differs. No file per function where a group is in sight. Such a file starts with a small letter; a file named after the class, component or data object it holds (`Resource.ts`, `Member.logic.ts`) takes that name's spelling.
- Third-party APIs are the exception to the two rules above. Everything that deals with a foreign system lives under `src/apis/[service]/` — the client, the foreign system's own data shapes, the operations against it, its logging views. This code does not move to a top-level `interactions/` or `data/`. Complex API logic may well follow the same interaction / `.logic.ts` pattern, but inside that service's folder. The point of the folder is that foreign shapes stay contained and are translated to Gradido types at a visible place.
- `src/apis` is not uniform yet and its final structure is still an open question. Read what is there as the current state, not as a settled convention, and do not generalise a pattern from a single folder. `apis/anthropic/crea/` in particular is vibe-coded and must **not** be used as a model — its documentation is the best in the tree, which makes it far more tempting to copy than it has earned.
- "Context" and "role" are DCI's terms, and the principle is kept: data objects stay plain, behaviour is added per use case instead of living on the model. What differs from textbook DCI is the mechanism — composition instead of inheritance or runtime role-injection. A role takes the object and adds behaviour around it; it does not derive from it. That is deliberate: the models have an externally fixed shape (TypeORM entities today, valibot-validated objects later), so deriving from them to attach behaviour is not an option, and composing behaviour is what the wider move away from deep inheritance hierarchies points to anyway.
- A context is a plain function, not a class — unlike most DCI examples, which come from languages where everything must be a class. 
- Use classes only where an object genuinely carries state and invariants (`GradidoUnit`); reach for functions everywhere else. 
- Exception: the repositories in `database/src/repositories/` (`UserRepository`, …) are classes, though the TypeScript one holds no state. The native implementation derives from it (`NativeUserRepository extends UserRepository`), holds the native query handle and overrides only what runs natively; everything else, and every call with a Drizzle `tx`, falls back to `super`. `AppDatabase` picks one of the two. A repository method that only forwards to a query function is fine: it is the place the native class overrides.
- A TypeScript developer should have an easy time reading and understanding the code.
- Validation: valibot schemas in `*.schema.ts`, kept next to what they validate. Validate at the boundary, then trust the parsed type inward. Export both `v.InferInput` and `v.InferOutput` types where a schema transforms.
- Base schemas: a schema for a general shape that more than one domain needs -- a uuid, an e-mail address, bytes spelled as hex, a positive integer -- lives in `shared/src/schema/base.schema.ts`, with its test beside it. A domain schema composes it (`v.pipe(hexBytesSchema, v.length(16))`) instead of repeating the regex or the check. Before writing a check, look there; and when a check you are writing is not about your domain, it belongs there.
- **Define a schema once.** Before writing a schema, search the whole repository for the same key or check, not just the surrounding file. When a second package needs a schema that already exists, move it to the lowest package both can import from (respecting the dependency direction above) and let both reference it — never copy it. Environment keys that several services read live in `config-schema/src/common.schema.ts`, named like the variable; each service wraps it in `v.optional(KEY, default)` itself. General shapes go to `shared/src/schema/base.schema.ts` as above.
- Enums: `src/data/[Name].enum.ts`.
- Tests: co-located `*.test.ts`, run with `bun test`. What a test covers and how it mocks: see *Testing strategy* below.
- Test helpers: a file that only tests use -- a stub of the browser, a fixture, a builder of test data -- does not lie in `src/`. It goes into the workspace's folder `test/` beside `src/` (as `backend/test/helpers.ts`), and the tests import it from there. That holds also where the workspace has a folder `tests/`: that one is for the Playwright specs and what belongs to them. `src/` holds what ships and the `*.test.ts` beside it, nothing else.
- Fake timers in Jest tests: use `useFakeTimersForDrizzle()` from `backend/test/helpers.ts` (or `dht-node/test/helpers.ts`) instead of `jest.useFakeTimers()`. Jest also fakes `process.nextTick`, which mysql2 — Drizzle's driver — needs to deliver every result, so any Drizzle query under plain fake timers hangs until the hook or test timeout. TypeORM runs on the `mysql` package and is unaffected, so this only surfaces once a query on that path moves to Drizzle.

## Pull request titles

CI checks the title (`.github/workflows/lint_pr.yml`): `type(scope): subject`, as Conventional Commits.

- `type`: one of the Conventional Commits types (`feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `ci`, `perf`, `style`, `build`, `revert`).
- `scope` is required, exactly one (the header pattern allows no comma), from: `backend`, `frontend`, `admin`, `database`, `dlt-database`, `release`, `federation`, `dht`, `dlt`, `workflow`, `docker`, `other`, `shared`, `shared-native`. The Mithril wallet is `frontend`; there is no `core`, `inspector` or `frontend-mithril` scope.
- The subject does not start with a capital letter: `refactor(frontend): mithril wallet step 4`, not `… Mithril wallet step 4`.
- `[WIP]` in front skips the check while the work is in progress.

# Testing strategy

Three levels, each testing what only it can see. None replaces another.

| Level | Tests | Where | Database |
| --- | --- | --- | --- |
| Unit | the logic of one function, everything it calls is mocked | next to the function | no |
| Query | the SQL semantics of a query | `database/src/queries/[tableName].test.ts` | yes, real |
| Integration | a resolver or route assembled: request through Apollo (or Elysia), the real queries, only the foreign system (`fetch`, clock, mail) faked | `[Name].database.test.ts` next to the resolver or route | yes, real |

A real database belongs in two places only: the query tests in `database`, and the few integration tests. Everything else runs without one.

**Unit tests are the default.** Every function with its own logic gets them. A resolver is tested as a unit as well: its methods are called directly, with `database`, `core` and the other modules it calls mocked (reference: `backend/src/graphql/resolver/EmailChangeResolver.test.ts`). Every branch and edge case of the resolver is decided there. A test checks the function's own decisions — which branch, which arguments go out, what comes back, which failure is returned or thrown — and nothing below it. What a called function does is that function's test.

**Query tests** cover what a mock cannot: joins, conditions, upsert behaviour, paging, constraints.

**Integration tests stay few** — a handful per resolver or route, not one per branch, and they do not repeat the edge cases of the unit tests. They cover what only the assembled stack shows:

- **The interplay:** the request through Apollo (`testEnvironment()`'s `mutate`/`query`), or for the new non-Apollo routes through the Elysia app over HTTP (`backend/src/server/routes/redeemPreview.database.test.ts`); the rights of `@Authorized` (a link from a mail is opened by nobody who is signed in); the queries against the real schema; what the client gets back.
- **What the database decides:** locks and transactions — a request that has to wait for a lock and see what was written meanwhile, a refusal that must not roll back what it released —, columns the database fills itself (`ON UPDATE`), constraints.
- **Drift:** a mock that no longer matches the real signature, a URL built differently than the server routes it, a cache returning a stale object.

Reference: `backend/src/graphql/resolver/EmailChangeResolver.database.test.ts`. A lock is tested by holding it, not by firing two requests at once and hoping they overlap: the test takes the lock in its own transaction, starts the request, waits with `dbWaitUntilRowLockAwaited` until InnoDB shows the request waiting for the lock (not a fixed delay: that proves nothing and slides on a slow machine; not a poll of one's own either: InnoDB's lock views are cached, and stay as they are while they are read more often than every 100 ms), writes what the request must see, commits, and only then awaits the request — awaiting it inside the transaction deadlocks until the lock wait timeout.

Existing resolver tests that run every branch through Apollo against the database are the old style. When one is touched, its branches move into unit tests and a few runs stay behind as the integration test.

## Unit tests that run under Jest and Bun

`backend` and `dht-node` still run Jest, the target is Bun. A unit test is written so it runs under both without change. Reference implementation: `dht-node/src/dht_node/validateCommunity.test.ts`. The rules:

- Use only what both offer: `jest.fn`, `jest.mock`, `mockReturnValue…`, `mockResolvedValue…`, `mockImplementation…`, the `…Once` variants. Bun has **no `jest.requireActual` and no `jest.mocked`**.
- A `jest.mock` factory therefore returns its own fakes, never a spread of the real module. With Jest the factory replaces the **whole** module, so it must supply everything the module under test imports from it — including enum values it reads (only the values used, not the whole enum). A real module that pulls in `database` (e.g. `core`) is mocked as well, or the test needs a database after all.
- Declare the fakes **before** the `jest.mock` calls and name them `mock…` (Jest only lets a hoisted factory reach variables with that prefix).
- Import the module under test with `await import(...)` in `beforeAll`, not with a static `import`. Jest hoists `jest.mock`, Bun does not; the dynamic import makes sure every mock is registered first in both. Static imports are fine for modules that are not mocked (e.g. `shared`).
- `jest.resetAllMocks()` in `beforeEach`, not `clearAllMocks`: `clear` leaves unused `…Once` values queued, and they answer in the next test. In `backend`, where the module under test calls `getLogger` while it runs (not only at load), reset the test's own fakes one by one with `mockReset()` instead: `resetAllMocks` also empties the log4js fake of the shared test setup, and `getLogger` then returns `undefined`.
- Bun keeps a module mock for the rest of the process. A workspace whose Bun tests mock modules runs `bun test --isolate` so each file gets a fresh module registry. Without it, a mock leaks into every later file.
- No `testEnvironment()`/`cleanDB()`: a unit test in `backend` runs in the parallel run, where the database is unreachable — which proves it does not need one.
- Fake timers: plain `jest.useFakeTimers()`. No query runs, so the mysql2 problem above does not arise. Do not import `test/helpers.ts` into a unit test: it pulls in `database`, the server and Apollo.

## Tests do not know how fast the machine is

A test waits for an event, never for an assumed duration, and never assumes an order of requests the app does not guarantee. A CI runner is many times slower than a developer's machine, and a race that never shows there fails here.

- **No `waitForTimeout`, `sleep` or `networkidle` to wait for something.** Wait for what the test is about: a visible effect, the request, a promise the mock resolves when it is called. A loop that polls has no count of attempts sized for a fast machine; the test's own timeout is its bound.
- **What must not happen needs a point in time after which it would have happened.** `toHaveCount(0)` or `toEqual([])` right after a click passes before anything could show. In the Playwright specs `settled(page)` (`admin/tests/fixtures/graphql.ts`) is that point for what follows from an answer or directly from the click: every request sent is answered, and the app has drawn. It knows nothing of timers: what comes after a pause needs the clock moved past that pause first (`page.clock.runFor`, as for the signer search in `admin/tests/creaSettings.spec.ts`), or an event that comes later still. Nor does it see other work that is no request of the app, such as the import of a language's texts, which `authenticate` in the admin awaits after the answer to `verifyLogin`: what depends on such work is checked after an event that shows it is done (the page it leads to, a text in that language). Elsewhere send something after it that is sure to arrive later, and wait for that (`database/src/AppDatabase.test.ts`). The test has to fail without the code it guards.
- **A mocked answer changes in reaction to the request that changes it**, inside the answer function of the mutation, not at a moment the test believes the app has already asked.
- **Where seconds decide, the clock is the test's:** fake timers, or `page.clock` with `runFor`. `page.clock.install()` alone lets the time run on; where a few seconds more would change the outcome, stop it with `holdClock(page)`.
- **A lock is waited for at the database** (`dbWaitUntilRowLockAwaited`), see above.
- **A fixed time is right only as the bound of a failure**, generous, or where more time cannot change the result (two rows that need different timestamps).

To try it: `taskset -c 0,1 bunx playwright test --workers=6` runs a Playwright suite on two cores with too many browsers.

## Mocking calls inside the same module

`jest.mock` and Bun's `mock.module` replace a module as seen by its importers. A call from one function to another **inside the same file** never goes through that, so it cannot be mocked. Exporting the callee (e.g. as `…__test`) makes it testable on its own, but the caller's test still runs it for real.

When a function's test needs a callee mocked, the callee belongs in its own module — which is usually what the architecture asks for anyway: steps of a multi-step flow are roles under `interactions/`, plain rules go to `data/*.logic.ts`. Do not work around it with spies on the module object or by passing functions as parameters only for the test.

## What not to assert

- Log messages, unless the log *is* the behaviour (an error report nobody else sees). Asserting log text ties the test to wording.
- The exact call sequence of things the function does not decide. Assert arguments and outcomes that carry meaning; a pure refactoring must not turn a test red.
- Every mock that was not called — only those whose absence is the point (no handshake when nothing was verified, no write when the batch is empty).

## Checking that a test can fail

A new unit test is only worth something if it fails for the bug it is about. When the test guards a specific decision, break that decision once (`continue` → `break`, `<` → `<=`) and check that exactly the matching test turns red — not none, and not half the file.

# Performance

Always weigh performance and readability together — neither is traded away silently for the other.

- **Database operations are expensive.** Every round trip costs, however cheap the query itself. No queries inside loops: fetch what a loop needs in one query and write its results in batches.
- **Moving large amounts of data into Node.js is expensive too.** Analysing or aggregating large datasets belongs in the database as far as it can go; only the result travels to Node.js.
- **Loading a whole table into memory is the exception**, not the pattern — justified only where the logic cannot run in SQL (migration `0116` builds aliases with a transliteration that exists only in TypeScript).
- **"It only runs once" is no argument.** There are ~150 migrations, each runs on every community server before its services come up, and a fresh setup with data runs all of them. CI runs them against an empty database, so their cost never shows up there — it has to be caught in review.
- **A refactoring that ends with more database requests than before is not finished.** Count the requests on the path before and after. If the number went up, go back over it: there is almost always a more elegant way with less code and, above all, fewer requests — a constraint the database already enforces instead of a reservation, one insert with the value instead of an insert followed by an update, one query over all candidates instead of a second round. Only when that search comes up empty may the extra request stay, and then the comment says why.

## Migrations

- A data migration that loads rows into JS, changes them there and writes them back does so in batches of 500 rows. A table that stays small by its nature (`creation_groups`, rows an admin creates by hand) may be written in one statement.
- Import as little as possible. A migration must keep doing exactly what it did when it was written, so it carries a frozen copy of the rules it applies instead of importing helpers that keep evolving (see `0116`). Import only what cannot reasonably be rebuilt in plain TypeScript or SQL — `0102` needs the decay calculation from `shared-native`, `0116` the transliteration tables.

# Error handling

This is not throw-vs-return as a blanket rule — it depends on what kind of failure it is. There are no throw-free zones in this codebase; the question is always which kind of failure you are looking at.

The main reason to return expected failures rather than throw them: TypeScript has no checked exceptions. A signature `Promise<User>` does not reveal that the function throws, so nothing forces the caller to handle it and nothing breaks when the failure mode changes. `Promise<Result<User, DBNotFoundError>>` puts the failure in the contract, and the compiler makes the caller deal with it. Secondary, and only relevant in hot paths: `throw` also costs more, because constructing an `Error` captures a stack trace.

**Throw on programmer error.** A function called with parameters it was never meant to receive is a bug in the caller, not a runtime condition. It should crash, loudly and as early as possible — ideally during testing. Do not soften these into return values; a swallowed programmer error is a bug that ships. This applies everywhere, query functions included — a query handed a nonsensical argument may well throw. What matters is the kind of failure, not the layer it happens in.

**Return expected failures.** Anything that can legitimately go wrong at runtime — row not found, insert rejected, unhandled enum value — is an expected result, not an exception. Return the combined result object from `shared`:

```ts
type Result<T, E = Error> = { success: true; value: T } | { success: false; error: E }
type VoidResult<E = Error> = { success: true } | { success: false; error: E }
```

`success: true` carries `value`, `success: false` carries `error`. Use `VoidResult` when there is nothing to return on success.

**Exempt: functions that always succeed on valid input.** If correct parameters always produce the expected result, there is no failure to model — return the value plainly. Do not wrap these in `Result`:

```ts
export const durationInMinutesFromDates = (startDate: Date, endDate: Date): number => {
  const diff = endDate.getTime() - startDate.getTime()
  return Math.floor(diff / (1000 * 60))
}
```

**`try`/`catch` belongs at the edge.** Once the migration is done, catch blocks should sit mainly at the boundaries to the outside world (the API layer), where a crash must be turned into a response. There may be exceptions, but a `try`/`catch` deep inside the call graph is a sign that an expected failure is being thrown instead of returned.

**New error types extend `DomainError`** (`shared/src/errorTypes.ts`, sets `name` from the constructor). Keep them flexible: take the parts as constructor fields and compose the message, rather than accepting one pre-formatted string. This keeps the data inspectable by the caller instead of only readable by a human.

```ts
export class DBNotFoundError extends DomainError {
  constructor(
    public readonly table: string,
    public readonly where: string,
  ) {
    super(`DB_NOT_FOUND in ${table} where: ${where}`)
  }
}
```

Reference implementation: `database/src/queries/dltTransactions.ts` — small error factories at the top of the file, `Result`/`VoidResult` on the functions that execute (the `…Query` builders return the query itself and carry no result type).

**Status:** this approach is new and only applied in a few places so far. Existing code largely still throws. Use it for new code; do not treat throwing code you encounter as the pattern to copy.

**Where this is heading:** once valibot validates input across the board, the many scattered `if`/`else` checks become unnecessary — invalid input is rejected at the boundary, so the code below it can state what it does instead of repeatedly re-checking that it may.

# AI-generated code

When an AI creates a whole new file, that file is marked as AI-generated with a comment on the first line. In TypeScript, JavaScript and C-family files (`.ts`, `.tsx`, `.js`, `.jsx`, `.c`, `.h`) that is a line comment:

```ts
// AI-GENERATED — not an architecture reference
```

Other file types need their own comment syntax — `//` is not a comment there and would break the file. Use the form that matches the language, with the same marker text:

- **GraphQL** (`.graphql`) — a `#` comment on the first line when creating a new file with AI:

  ```graphql
  # AI-GENERATED — not an architecture reference
  ```

- **Vue SFC** (`.vue`) — an HTML comment above the first block, not inside `<template>` when creating a new file with AI:

  ```vue
  <!-- AI-GENERATED — not an architecture reference -->
  <template>
  ```

This applies to new files written by an AI, not to edits an AI makes to existing human-written files. The marker text is identical everywhere and is a plain, greppable string on purpose, so one search covers every comment syntax: `grep -rn "AI-GENERATED" --include='*.ts' --include='*.tsx'  --include='*.js' --include='*.jsx' --include='*.vue' --include='*.graphql' --include='*.c' --include='*.h'` shows at any time which parts of the tree have not been through a human.

**Marked files must not be used as an architecture reference.** Do not copy their structure, their file layout, or their patterns into new code, and do not treat them as evidence of how something is done here. Fluent code and thorough comments are not evidence of a considered design — an AI produces both regardless, which makes generated code more tempting to imitate than it has earned (`apis/anthropic/crea/` is the example in this repo). Take conventions from this document and from the reference implementations it names, never from unreviewed generated code.

Remove the marker once a human has reviewed the file and stands behind it. A marker that is never removed stops meaning anything.

# Code shape

Compact and readable beats visibly thorough. Volume is expensive three times over: a human reads it, an AI pays tokens for it, and the more there is, the easier the one line that matters is overlooked. When in doubt, leave it out. A line that decides nothing -- a guard for a case that cannot occur, a branch the type lists but the code never reaches, a value taken apart only to be put back together, a function that only hands its arguments on -- is a line to read, to keep in step, and to get wrong. The legacy code is full of them, and generated code adds its own; do not add more. Measure: for every line, what does it decide? If the answer is nothing, it goes.

- **Let valibot do the shape work.** Picking fields out of an object, converting them and copying them into a new one is one `v.parse`, not a destructuring followed by an object literal. The schema already says what belongs and how it is spelled; the `v.object` drops what it does not name, so a spread with a wider object is fine. Drizzle hands out a schema for every row (`createSelectSchema`/`createInsertSchema` in `database/src/schemas/drizzle.schema.ts`), so a row rarely needs a hand-written schema or a hand-written copy.

  ```ts
  // not this
  const { alias, gradidoId, communityUuid } = recipientUser
  return { alias, gradidoId, communityUuid, avatarUpdatedAt }
  // this
  return v.parse(userPublicInfoWireSchema, { ...recipientUser, avatarUpdatedAt })
  ```

- **One decision per branch.** A `Result` is `success` or not: check it once, return early, go on with `value`. Do not add a branch for an error class only because the union names it; if the code cannot reach it, the branch is noise. Where the kind of failure does not change what happens next, do not branch on it to word a log -- log `error.message`.
- **Destructure to use, not to rename.** Pulling fields out of an object is for using them several times under a short name. Pulling them out to pass them on individually, or to assemble another object, is not a reason.
- **A type error is a finding, not an obstacle.** Never silence one: no `as`, `as unknown as`, `!`, `any`, `@ts-ignore` or `@ts-expect-error` to make the checker quiet, and no union widened (`string | Uuid`) so that both sides fit. An error often says that the architecture is wrong: a value parsed in the wrong place, a field typed nullable that cannot be null, a boundary that hands on raw input. Find out why the types disagree and fix that. Where a cast really is right (the value was checked where TypeScript cannot see it, such as by a native module), a one-line comment names that check.
- **No defensive extras.** A check the caller already made, a null guard on a value the type says is there, a fallback for an input the boundary already rejected -- none of these make the code safer, they make it longer. If a case genuinely needs handling, handle it; if it cannot occur, say so with a type or a schema, not with an `if`.
- **No function that does nothing new.** A name is an abstraction, and an abstraction has to pay for the jump the reader makes to follow it. A one-line helper used once, a wrapper that calls the next function with the same arguments, a "step" that only renames what it was handed -- each is a detour that hides what happens rather than explaining it. Inline them. A function earns its name when it is called from more than one place, when it carries a decision the caller should not have to read (and that decision has its own test), or when the name tells the reader at the call site what an inline body would hide -- `mapResponse: signedEncryptedJsonResponse` says in the route list that this answer goes out sealed, and keeps that line in the same form as `mapResponse: signedJsonResponse` on the routes beside it; `(ctx) => signedJsonResponse(ctx, true)` would say neither. Generated code in this tree leans to the opposite; when you touch such a function, fold it away.
- **A one-line function: when it goes, when it stays.** Count its call sites outside tests, as they are in the code now, not as they are planned.
  - *One call site:* inline it. "More readable" and "will be reused" are not exceptions.
  - *Two or more call sites:* it may stay, if its name says exactly what the line does. A reader who sees only the name must not expect something else: `isSchemaMismatch` for a comparison with a GraphQL error code read like a check of a valibot schema, and went.
  - *Any number of call sites, also none yet:* it stays if it is one part of a group that callers use together and that has to stay in step -- the read beside the write of the same storage, the encode beside the decode -- and at least one other part of the group is longer than one line. A one-line `readText` stays beside a longer `readObject` and `write` of the same storage: together they are the one place that says how a value lies there.

  Where none of the three fits, or it is not clear which does, inline.
- **A comment describes the code as it is, not how it came to be.** It says what the code does and why it does it this way now. What it used to do, what was removed, which bug led to a line, who changed it -- that is history, and history is in git (`git log`, `git blame`). Not `// not m.Attributes any more: its index signature hid that busy was gone`. Where a comparison with an alternative explains the decision, name the alternative as it stands today, not as a former state. And no comment for what a TypeScript or Mithril developer knows anyway (that a type without an index signature rejects an unknown attribute): such a comment explains the language, not this code.
- **A top-level function is declared with `function`**, not as `const name = () =>` or `const name = async () =>`: the keyword tells at a glance that a function is defined here. Callbacks written inline stay arrow functions.
- **Read it back as the other person.** The question is not whether the code is thorough but whether a TypeScript developer sees in one pass what it does. Three dense lines that carry the whole decision beat ten that carry it in pieces.

# Judgement calls

- **Build on the concepts that are already there.** Before changing or extending code, look at how the surrounding code — the sibling roles, the neighbouring functions — already solves the same thing, and use that same concept. A second mechanism for something the code already answers makes it harder to understand, even where it looks cleaner locally: a small wart such as an unused `_param` costs less than a new concept. Two exceptions: a file with `AI-GENERATED — not an architecture reference` on its first line is no model (see above), and where this document names a pattern as legacy (TypeORM, throwing expected failures), the document wins.
- Prefer moving code to the new architecture over duplicating it into both.
- When old and new coexist for the same concern, the new location is the single source of truth; the old path delegates to it rather than reimplementing.
- Pure refactoring means no behaviour change: same inputs, same outputs, same side effects, same errors.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
