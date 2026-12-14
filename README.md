# CloudSaver

CloudSaver is a small cloud-cost optimization and waste-tracking demo. Teams
record cloud resources, evaluate simple usage rules, and route recommendations
through an approval workflow. It uses sample/user-entered data only; it does not
connect to AWS, Azure, or Google Cloud APIs.

## What is in this repository

### Server (`server/`)

- `src/server.js` loads configuration, validates the JWT secret, applies the
  optional DNS resolver configuration, connects to MongoDB, and starts Express.
- `src/app.js` configures Express middleware and mounts API route modules.
- `src/config/database.js` connects Mongoose to the configured MongoDB URI.
- `src/config/dns.js` optionally applies comma-separated DNS server IPs for
  MongoDB SRV lookups.
- `src/config/jwtSecret.js` rejects missing, weak, sequential, and placeholder
  signing secrets.
- `src/models/User.js` stores account profile, role, and bcrypt password hash.
- `src/models/Resource.js` stores cloud-resource details and audit user IDs.
- `src/models/WasteRule.js` stores admin-managed usage/age conditions and
  estimated-savings settings.
- `src/models/Recommendation.js` stores a flagged action, estimated monthly
  savings, state, and status history.
- `src/routes/` defines auth, resources/CSV, rules/recommendations, approval, and
  dashboard endpoints, including authentication and role checks.
- `src/controllers/` translates API requests into service calls and responses.
- `src/services/` contains auth, resource, CSV validation/import, rule
  evaluation, approval transition, and dashboard aggregation logic.
- `src/middleware/` contains authentication/authorization, request validation,
  login throttling, and centralized error handling.
- `src/utils/passwordValidation.js` enforces bcrypt's 72 UTF-8-byte limit.
- `src/scripts/seedAdmin.js` creates one Admin account from environment
  variables; it refuses to overwrite an existing account.
- `tests/` contains Jest/Supertest tests and `testDatabase.js`, which requires a
  dedicated `cloudsaver_test` database and refuses unsafe cleanup targets.
- `package.json` lists API dependencies and run/test/seed scripts;
  `package-lock.json` pins their resolved versions.
- `.env.example` documents configuration keys. Copy it to `.env` locally and
  replace placeholders; `.env` is ignored by Git and must never be committed.
- `jest.config.js` configures the backend test runner.

### Client (`client/`)

- `index.html` is the Vite page entry point.
- `vite.config.js` enables the React Vite plugin.
- `src/main.jsx` mounts the React application and stylesheet.
- `src/App.jsx` contains sign-in/sign-up and the dashboard, resource, CSV,
  rule, and recommendation pages. UI role checks improve navigation, while the
  API remains responsible for authorization.
- `src/api.js` sends API requests, attaches the JWT, and surfaces API errors.
- `src/style.css` contains layout, responsive styling, forms, tables, and charts.
- `package.json` defines Vite development and production-build commands;
  `package-lock.json` pins client dependencies.

### Demo data

- `sample-resources.csv` is a small importable inventory. Its header columns
  must be `name,provider,type,owner,team,monthlyCost,usagePercent,lastUsedDate`.
  CSV upload accepts files up to 256 KB and returns row-level validation errors.

## Local setup

Requirements: Node.js 20.19 or newer, npm, and a MongoDB database you control.

1. Install packages:

   ```sh
   npm install --prefix server
   npm install --prefix client
   ```

2. Copy `server/.env.example` to `server/.env`. Set a MongoDB URI, a separate
   test URI whose database name is exactly `cloudsaver_test`, and a random
   `JWT_SECRET` of at least 32 bytes. Optionally set `DNS_SERVERS` to a
   comma-separated list such as `8.8.8.8,1.1.1.1` if your resolver cannot
   resolve Atlas SRV records. Leave it blank to use system DNS.

3. Configure `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the local
   environment file, then create the initial Admin:

   ```sh
   npm run seed:admin --prefix server
   ```

   Registration creates Engineer accounts only. The seed command requires a
   password with at least 10 characters and no more than 72 UTF-8 bytes.

4. Start the API and client in separate terminals:

   ```sh
   npm start --prefix server
   npm run dev --prefix client
   ```

   The API listens on port 5000 by default. To use a different API origin in
   the client, set `VITE_API_URL` before starting Vite (for example
   `http://localhost:5000/api`).

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`
- `GET|POST /api/resources`, `GET|PUT|DELETE /api/resources/:id`
- `POST /api/resources/upload/csv`
- `GET /api/rules`, Admin-only `POST|PUT|DELETE /api/rules`
- Admin-only `POST /api/rules/evaluate`; authenticated
  `GET /api/rules/recommendations`
- Engineer `POST /api/recommendations/:id/request`
- Admin `POST /api/recommendations/:id/approve` or `/dismiss`
- Authenticated `GET /api/dashboard`

Engineers may request actions for recommendations tied to resources they
created. Admins manage rules and approve or dismiss requested actions. An
approval changes the recommendation to `Resolved`; each transition appends
actor, status, timestamp, and optional note to history.

## Tests and dashboard metrics

The backend tests require both `MONGODB_URI` and `MONGODB_URI_TEST`. The test
helper only accepts the dedicated `cloudsaver_test` database and verifies the
active connection before clearing collections. Never point it at development
or production data.

Run the API tests and build the client:

```sh
npm test --prefix server -- --runInBand
npm run build --prefix client
```

Dashboard spend is calculated from recorded resources grouped by provider and
team. Potential savings sum recommendations in `Flagged` or `Requested`;
achieved savings sum `Resolved` recommendations. These are estimates based on
configured rule percentages, not provider billing data.
