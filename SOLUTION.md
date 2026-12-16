# Solution notes

All five tasks are implemented in the backend and wired in the frontend, plus Cancel as a bonus. Rules, assumptions and data findings are in [docs/SPEC.md](docs/SPEC.md); every ID quoted below (AC#, A#, F#) refers to it.

## How to run

Requires Node.js 20.9 or newer and Docker.

```bash
docker compose up -d   # PostgreSQL on port 5555, seeded by init-db/init.sql
npm install
npm run dev            # http://localhost:3000
npm test               # 139 tests: domain rules, API handlers, components
```

`init-db/init.sql` now ends with a fix for the product id sequence (F2). A database created before that fix needs `docker compose down -v` before `docker compose up -d`, or the `setval` statement at the end of `init.sql` run once.

The page has three tabs: **Orders** (task 1, 2, 3 and Cancel), **Search users** (task 5) and **Report** (task 4).

## What was built

| Task | Endpoint | Frontend |
| --- | --- | --- |
| 1. Complete the table | `GET /api/orders`: user, model, tags, order date, current status and its date | 9 columns, one cell each. Next Step and Cancel are disabled when the status does not allow them (A13) |
| 2. Add product | `POST /api/products`: validates the payload, the description against the album titles (A3) and the tags against the existing ones (A14, A15). One transaction | Form with suggestions: models and tags from the loaded orders, descriptions from the album titles (A16). Digits-only number fields. Server errors shown in the form |
| 3. Update order status | `POST /api/orders/{id}/next-status`: Pending → Shipped → Delivered, `409` when there is no next status | Next Step calls it, locks its row while in flight and shows the new status at once |
| 4. Report | `GET /api/reports/orders`: orders per product, year, month and current status for the last 12 calendar months (A5-A7) | Report tab: a line per product and month, a column per status, optional product filter (A17) |
| 5. Search | `GET /api/users/search?model=&description=&tags=&startDate=&endDate=&gears=`: users with an order matching every filter, with those order ids | Search users tab with suggestions, date pickers, and result, empty and error states |
| Bonus: Cancel | `POST /api/orders/{id}/cancel`: only Pending orders (A12, inferred from the data; on a real team I would confirm it first) | Cancel asks for confirmation |

Errors always have the shape `{ "error": string }`, plus `details` for validation errors. Unsupported methods return `405` with an `Allow` header.

## Design decisions

- **Rules are pure functions in `src/domain/`**: status transitions, payload and filter validation, the search SQL builder, the report window. They are tested without a database or HTTP, and shared by API and UI where both need them: the table enables its buttons with the same `nextStatus` and `canCancel` the endpoints enforce.
- **SQL lives in `src/database/`, handlers in `src/pages/api/` stay thin**: validate, call, map, answer. Every value reaches PostgreSQL as a bind parameter.
- **Status changes run in one transaction that locks the order row** (`SELECT ... FOR UPDATE`), so two clicks cannot skip a status, and always leave exactly one current status row. Next Step and Cancel share `changeOrderStatus`; only the target status differs.
- **Validation happens at the boundary, cheapest first**: payload, then the external albums service, then the database. All field problems are reported at once.
- **Expected failures are `CustomError`s** with their HTTP status. Anything else is logged and answered with a generic `500`.
- **"Current status" has one definition everywhere** (table, transitions, report): the latest row marked current (A1), because the seed has orders with two (F1).
- **Dates are UTC end to end** (F6): the database runs in UTC, `pg` is told so, and the UI formats in the browser's time zone.

## Findings in the provided code and data

| Finding | Fix |
| --- | --- |
| `GET /api/orders` did not release the connection when the query failed. The provided test passed only because mocks were not reset between tests | `pool.query`, which always releases; mocks reset in every test |
| Handlers never answered unsupported methods, so those requests hung | `405` with `Allow` header |
| Table rows had 3 cells for 9 columns: Next Step sat under "User" | One cell per column |
| Orders 21 and 48 have two current statuses (F1) | Latest current row wins; status changes repair it |
| The product id sequence was never advanced past the seeded ids (F2): the 12th new product would fail | `setval` at the end of `init.sql` |
| Dates were shifted by the local UTC offset (F6) | UTC parser for `TIMESTAMP` columns |
| `CustomError` dropped its message from `Error` (no message in stack traces) | Passes it to `super` |
| Text typed into number inputs overlapped their labels | Digits-only text inputs |
| `next lint` no longer exists in Next.js 16, and ESLint is not installed | Not changed, listed below |

## Where to change what

| If this changes | Change here |
| --- | --- |
| Status order (e.g. a new "In production" step) | `src/domain/orderStatus.ts:7` `NEXT_STATUS`, plus a row in `states` |
| Which statuses can be cancelled | `src/domain/orderStatus.ts:13` `CANCELLABLE` |
| Which history row is the current status | `src/database/orders.ts:34` and `src/database/orderStatus.ts:17` (`ORDER BY sh.history_id DESC`), and the report's CTE in `src/domain/report.ts:41` |
| Product limits (year, gears, model length) | `src/domain/product.ts:20`, `:22`, `:54` |
| How a description matches an album title | `src/domain/product.ts:80` `matchesAlbumTitle` |
| Allow creating new tags | `src/domain/product.ts:86` `resolveTags`, and an insert in `src/database/products.ts` |
| Albums service timeout | `src/server/albums.ts:6` |
| A search filter (e.g. model partial instead of exact) | `src/domain/userSearch.ts:83`-`102`, one line per filter |
| Report window (e.g. rolling 365 days) | `src/domain/report.ts:25` `reportWindow` |
| Database connection settings | `src/database/database.ts:14` |
| Date format in the UI | `src/utils/formatDateTime.ts:2` |
| Cancel confirmation | `src/components/OrderTable.tsx:123` |

## Testing

Test names start with the criterion they prove, e.g. `AC14: moves a Pending order to Shipped`.

| Level | Where | What |
| --- | --- | --- |
| Domain | `src/__tests__/domain/` | Rules and edge cases as tables: transitions, validation, date windows, SQL building, LIKE escaping |
| API | `src/__tests__/api/` | Status codes, error bodies, transaction order, rollback and connection release, with the database mocked |
| Other server code | `src/__tests__/server/`, `src/__tests__/database/` | Albums client failures, UTC date parsing |
| Components | `src/components/__tests__/` | Columns and cells, button states, form submission and errors, search and report views |

Every endpoint was also checked by hand against the seeded database. That check found a bug the mocked tests could not: the report grouped by an alias named `year`, which PostgreSQL resolves to `products.year`.

## With more time

1. **Integration tests against a real PostgreSQL** (e.g. Testcontainers) for the SQL, which unit tests with mocks cannot verify, as the `year` alias bug showed.
2. **`GET /api/tags`** as the source for the tag picker, so tags without orders are offered too (A16).
3. **`TIMESTAMPTZ` columns** instead of parsing `TIMESTAMP` as UTC (F6), and a unique constraint on `tags.name` (F4) and on `products_tags (product_id, tag_id)`.
4. **Configuration from environment variables** instead of credentials in `src/database/database.ts`.
5. **Pagination** for the orders list and the search, and indexes on the foreign keys used by the joins.
6. **Linting**: replace `next lint` with the ESLint CLI and install ESLint.
7. **Create the `QueryClient` once** in `src/pages/_app.tsx` (`useState`), instead of on every render.
8. **A cache for album titles** on the server, with a short expiry.

## Use of AI

I used Claude (Anthropic) as a coding assistant throughout this challenge. My role was to define the approach, make the product and design decisions, and verify the result; the assistant wrote most of the code and tests under that direction.

**How I worked**

- Spec first: before any code, I had the requirements written as numbered acceptance criteria and assumptions ([docs/SPEC.md](docs/SPEC.md)), and worked one criterion at a time, each one tested and committed before the next.
- Every ambiguity became an explicit, documented decision instead of a silent guess.

**Decisions I made**

- Cancel is not in the assignment. I chose to implement it, limited to Pending orders, inferred from the seed data and common practice, and documented that on a real team I would confirm the rule with the product owner first (A12).
- Unavailable actions are disabled rather than hidden, because I prioritised UX (A13).
- Tags: products may only use existing tags, never create new ones, and names match case-insensitively, both recorded as assumptions (A14, A15).
- Autocomplete without adding endpoints: suggestions come from data the page already has, with a proper `GET /api/tags` listed as the next step (A16).
- I questioned whether "a report for each product" meant all products or a selected one, which led to assumption A17 and the product filter, and asked for the report to be visible in the UI.
- I asked for the search results to show the user id and the matching orders, so each result explains why the user is in it.
- I kept the assignment README unchanged and put the solution notes in this separate file.

**How I verified it**

- I tested every feature in the browser against the seeded database and reported the UI issues I found (overlapping labels, unclear search results), which were then fixed.
- I reviewed the changes and the reasoning behind them, and I can walk through any part of the code in the review.

The assistant also surfaced several of the data findings (F1, F2, F6) while checking queries against the database; I decided how each one should be handled.
