# Specification

Backend endpoints, and their frontend wiring, for managing Mercedes-Benz car orders: list orders with their current status, add products, move an order to its next status, report orders per product over the last 12 months, and search users by the orders they placed.

- **Acceptance criteria (AC#)** restate the assignment as checkable behaviour. Every test name starts with the ID it proves.
- **Assumptions (A#)** are the decisions taken where the assignment is silent or ambiguous.
- **Data findings (F#)** are problems found in the provided seed data and code that affect the solution.

## API

All responses are JSON. Errors have the shape `{ "error": string }`, plus `details` for validation errors. An unsupported HTTP method returns `405` with an `Allow` header.

| Method | Path                            | Purpose                                  | Success |
| ------ | ------------------------------- | ---------------------------------------- | ------- |
| GET    | `/api/orders`                   | Orders for the table (task 1)            | 200     |
| POST   | `/api/products`                 | Add a product (task 2)                   | 201     |
| POST   | `/api/orders/{id}/next-status`  | Move an order to its next status (task 3) | 200    |
| POST   | `/api/orders/{id}/cancel`       | Cancel an order (optional, see A12)      | 200     |
| GET    | `/api/reports/orders`           | Orders per product per month (task 4)    | 200     |
| GET    | `/api/users/search`             | Users who placed matching orders (task 5) | 200    |

## Acceptance criteria

### 1. Order table

| ID  | Criterion |
| --- | --- |
| AC1 | `GET /api/orders` returns, for each order: `orderId`, `user` (name), `model`, `tags` (tag names, alphabetical), `orderDate`, `currentStatusDate`, `status`. |
| AC2 | The current status is the order's `state_history` row with `current_state = TRUE`. When there are several, the one with the highest `history_id` (A1). |
| AC3 | Orders are sorted by `orderId` ascending. |
| AC4 | The table shows the 9 columns (Order ID, User, Model, Tags, Order Date, Current Status Date, Status, Action, Cancel), with one cell per column in every row. |
| AC5 | Every row shows a "Next Step" button in Action and a "Cancel" button in Cancel. "Next Step" is enabled only when the status has a next one, Pending or Shipped (A13). "Cancel" is enabled only when the status is Pending (A12). |
| AC6 | The database connection is released after every request, including when the query fails. |

### 2. Add product

| ID   | Criterion |
| ---- | --- |
| AC7  | `POST /api/products` with `{ model, description, year, gears, tags }` stores the product and its tags, and returns `201` with the created product, including its id and tag names. |
| AC8  | The description must match the title of one album from `https://jsonplaceholder.typicode.com/albums` (A3). Otherwise `400`, and nothing is stored. |
| AC9  | Invalid payload returns `400` listing every invalid field: `model` (at most 100 characters) and `description` non-empty strings, `year` an integer (A11), `gears` an integer from 1 to 20 (A11), `tags` an optional array of non-empty strings. |
| AC10 | Tags must already exist: they are matched by name, case-insensitively (A14). A tag that does not exist is rejected with `400` naming it and listing the valid tags, and nothing is stored (A15). Repeated tags in the request are stored once. |
| AC11 | If the albums service fails or does not answer within 5 seconds, `502`, and nothing is stored. |
| AC12 | The product and its tag links are stored in one transaction: a failure stores nothing. |
| AC13 | The form suggests models and tags from the loaded orders and descriptions from the album titles; only listed tags can be chosen, and number fields accept only digits (A16). Submitting the "Add New Car" form calls the endpoint. On success the dialog closes and the form resets. On error the message is shown in the dialog, which stays open. |

### 3. Update order status

| ID   | Criterion |
| ---- | --- |
| AC14 | `POST /api/orders/{id}/next-status` moves Pending → Shipped and Shipped → Delivered, and returns `200` with the order's new status and its date. |
| AC15 | The previous current row is set to `current_state = FALSE` and a new row is inserted with `current_state = TRUE`, in one transaction that locks the order's history, so two clicks cannot skip a status. |
| AC16 | An order that is Delivered or Cancelled has no next status: `409`. |
| AC17 | An id that is not a positive integer: `400`. An order that does not exist: `404`. |
| AC18 | Clicking "Next Step" calls the endpoint and refreshes the table. The button is disabled while the request is in flight. |

### 4. Report

| ID   | Criterion |
| ---- | --- |
| AC19 | `GET /api/reports/orders` returns the number of orders per product, year, month and status, for orders placed in the last 12 months (A7). |
| AC20 | The response has the window (`from` included, `to` excluded, `YYYY-MM-DD`) and `rows`. Each row has `productId`, `model`, `year`, `month` (1-12), `status` and `orders` (count). Combinations without orders are omitted. |
| AC21 | Rows are sorted by `productId`, `year`, `month` and `status`. |
| AC31 | A Report tab shows the report with one line per product and month, a column per status and a total, the window it covers, and a product filter that defaults to all products (A17). |

### 5. Search

| ID   | Criterion |
| ---- | --- |
| AC22 | `GET /api/users/search` returns each user (`userId`, `name`, `email`) once if they placed at least one order matching **all** the given filters, with `orderIds`: their orders that match, so the result shows why the user is in it. |
| AC23 | `model`: exact match. |
| AC24 | `description`: partial match, case-insensitive. `%` and `_` in the input are matched literally. |
| AC25 | `tags` (comma-separated): the product has at least one of them. |
| AC26 | `startDate`: orders on or after this date. `endDate`: orders strictly before this date (A8). |
| AC27 | `gears`: exact match. |
| AC28 | Invalid filters return `400`: a date that is not `YYYY-MM-DD`, `startDate` after `endDate`, `gears` not a positive integer. |
| AC29 | Without filters, every user with at least one order is returned (A9). |
| AC30 | A search panel above the table offers every filter (model and tag suggestions, date pickers, digits-only gears), runs on submit, lists the users found with their id, name, email and matching orders, says when nobody matches, and shows validation errors. Clear resets filters and results. |

## Assumptions

| ID  | Assumption | Why |
| --- | --- | --- |
| A1  | When an order has several current rows, the one with the highest `history_id` is the current status. | The seed has such orders (F1) and their `change_date` values are identical, so the insertion order is the only reliable signal. |
| A2  | Status order is Pending → Shipped → Delivered. Cancelled is final. | Assignment, task 3. |
| A3  | The description must equal an album title after trimming spaces, case-insensitively. | "Match" is not defined. Exact text is too strict for user input, a partial match would accept almost anything. |
| A4  | Album titles are fetched on each request, with a 5-second timeout. | Simple and always up to date. A cache is listed under "With more time". |
| A5  | A product in the report is a `product_id`, shown with its model. | Model is not unique: CLA is products 21 and 22. |
| A6  | The status in the report is the order's current status (A1). | The table and the search use the same definition, so the numbers agree. |
| A7  | "Last 12 months" is the current calendar month and the 11 before it. | Calendar months match the grouping by month. A rolling window would cut the oldest month in half. |
| A8  | Dates are `YYYY-MM-DD`, in UTC like the stored timestamps (F6). `endDate` is exclusive ("before"). | Assignment wording. Exclusive end dates also avoid end-of-day boundary issues. |
| A9  | A search without filters is valid and returns every user who has orders. | No filter means no restriction. |
| A10 | "Next Step" is a `POST` to an action, not a `PATCH` of the status. | The client asks for "the next status" and the server decides which one. The call is not idempotent, so `POST`. |
| A11 | `year` is an integer from 1886 (the first Benz Patent-Motorwagen) to next year. `gears` is an integer from 1 to 20. `model` fits the `VARCHAR(100)` column. | Rejects obvious typos without blocking upcoming models. The gear limit is generous (production cars have at most 10) but stops absurd values. |
| A12 | Cancel is implemented as a bonus, and only a Pending order can be cancelled. Any other status returns `409`. | The table has a Cancel column and a Cancel button, but no task describes the rule, so it is inferred. From the data: all 13 cancelled orders in the seed go straight from Pending to Cancelled, none after Shipped. From common practice: once an order has shipped, stopping it is a return, not a cancellation. On a real team I would confirm this rule with the product owner before building it. |
| A13 | Buttons that cannot act are shown disabled, not hidden. The server still validates every transition. | The user sees which actions exist and which do not apply, and no click leads to a predictable error. The server stays the source of truth. |
| A14 | Tag names match case-insensitively (`suv` is `SUV`), and the stored tag keeps its existing spelling. | Tag names are labels, not codes: a different case is a typing difference, not a different tag. It also prevents near-duplicates such as `SUV` and `suv`. |
| A15 | New products can only use existing tags; unknown tags are rejected instead of created. A product may have no tags. | The assignment does not say tags can be created from this form. Tags are a shared catalogue used by the search (task 5), so free-text creation would fill it with typos and duplicates. Managing tags would be a separate feature. |
| A16 | The form's suggestions come from data the page already has or can read directly: models and tags from the loaded orders, descriptions from the public albums endpoint. No endpoint was added for them. The server still validates everything. | Good guidance for the user at no extra API surface. Limitation: a tag no order uses yet is not suggested. A `GET /api/tags` endpoint is the proper source and is listed under "With more time". |
| A17 | "A report of orders for each product" means one report covering every product, not a report for a product the user picks. The endpoint takes no product parameter and returns every product with orders in the window; the UI adds an optional product filter over that data. | "For each product" reads as a grouping, like "grouped by month, year and state". The filter covers the other reading at no API cost. With many products, a `productId` query parameter would move the filter to the server. |

## Data findings

| ID | Finding | Handling |
| --- | --- | --- |
| F1 | Orders 21 and 48 have two rows with `current_state = TRUE` (`init-db/init.sql:212`, `:239`). Order 48 is both Pending and Cancelled. | A1. Status changes always leave exactly one current row (AC15). |
| F2 | Products are inserted with explicit ids 12-27 (`init-db/init.sql:67`), so the `SERIAL` sequence stays at 1. The 12th new product would fail on a duplicate key. | `init.sql` now ends with a `setval` that moves the sequence past the seed. An existing database needs `docker compose down -v` to re-run the script, or the same statement run once. |
| F3 | All seed orders share the same `order_date`, the moment the script ran. | The report is tested with fixed data in unit tests. |
| F4 | `tags.name` is not unique, and products have no description. | If two tags share a name, the one with the lowest id is used. Descriptions are only validated for new products. |
| F5 | The seed comment says 50 orders; there are 48. | No impact. |
| F6 | Dates are `TIMESTAMP WITHOUT TIME ZONE` written by a database running in UTC, but `pg` reads them as the Node process's local time, so every date was off by the local offset (one hour on this machine, UTC+1). | `src/database/database.ts` registers a parser that reads them as UTC. Migrating the columns to `TIMESTAMPTZ` is listed under "With more time". |

## Out of scope

- Authentication and authorization.
- Pagination of the order list and the search.
- A migration tool. Schema changes go in `init-db/init.sql`.

## Test plan

| Level | Where | Covers |
| --- | --- | --- |
| Unit, pure functions | `src/__tests__/` | Next status rules, payload and filter validation, description matching |
| API handlers, database and HTTP mocked | `src/__tests__/api/` | Status codes, error bodies, transactions, connection release |
| Component | `src/components/__tests__/` | Table columns and cells, button states, form submission and errors |
