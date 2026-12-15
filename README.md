# CloudSaver: Cloud Cost Optimization and Waste Tracking Platform

A MERN application that detects idle cloud resources, recommends an action with an estimated monthly saving, and tracks each recommendation through an approval workflow.

Built for the Frigga Cloud Labs Software Developer Intern technical assessment.

> **Data note:** CloudSaver works on resources you add by form or CSV upload. It does not connect to AWS, Azure or Google Cloud.

---

## 1. The problem

Teams keep paying for cloud resources that nobody uses: idle servers, forgotten test environments, oversized databases. Nobody owns the question "should we switch this off?", so the cost continues.

CloudSaver gives a team one place to record resources, flag likely waste with simple rules, and make sure every flagged item gets an explicit decision.

## 2. Features

**Accounts and roles**
- Register and log in with JWT authentication
- Two roles: **Engineer** and **Admin**. Registration always creates an Engineer; the first Admin is created with a seed script
- Role checks are enforced on the server, not only hidden in the UI
- Login attempts are rate limited; passwords are hashed with bcrypt

**Resources**
- Add, edit, view and delete resources (name, provider, type, owner, team, monthly cost, usage %, last used date)
- Engineers can change only resources they created; Admins can change any
- CSV import: valid rows are imported, invalid and duplicate rows are reported by row number
- Duplicates are detected by trimmed, case-insensitive name and provider

**Waste rules (Admin)**
- Configure rules such as *usage below 10%* or *unused for 14 days*
- Each rule sets a recommended action (stop, downsize, delete) and an estimated saving percentage
- Running the evaluation flags matching resources and does not create duplicates when run again

**Approval workflow**
- `Flagged` → `Requested` (Engineer) → `Resolved` or `Dismissed` (Admin)
- Every transition is recorded with who, when and the new status
- Invalid transitions are rejected by the server

**Dashboard**
- Monthly spend by provider and by team
- Potential savings (flagged or requested) and achieved savings (resolved)
- If one resource matches several rules, only the largest saving for that resource is counted, so savings never exceed what the resource costs

## 3. Technologies

| Layer | Technology |
|---|---|
| Database | MongoDB (Atlas), Mongoose |
| Backend | Node.js, Express, JWT, bcryptjs, express-validator, multer, csv-parse |
| Frontend | React, Vite |
| Testing | Jest, Supertest |
| AI tool | Code0 (VS Code extension) |

## 4. Architecture

```
React (Vite)  ──HTTP + JWT──▶  Express API  ──Mongoose──▶  MongoDB Atlas
                                  │
        routes → middleware (auth, roles, validation) → controllers → services → models
```

```
server/
  src/
    config/        database, DNS and JWT secret checks
    middleware/    auth and roles, validation, login limiter, error handler
    models/        User, Resource, WasteRule, Recommendation
    routes/        auth, resources, rules, recommendations, dashboard
    controllers/   request and response handling
    services/      business logic: rules, CSV import, workflow, dashboard
    scripts/       seedAdmin.js
  tests/           Jest and Supertest tests
client/
  src/             App.jsx (pages), api.js, style.css
sample-resources.csv
```

Routes only describe URLs; controllers translate requests; **services hold the logic**, which keeps the rule engine and workflow testable without HTTP.

## 5. Setup

**Requirements:** Node.js 20.19+, npm, and a MongoDB database (a free MongoDB Atlas cluster works).

```sh
git clone <this repository>
cd <repository folder>
npm install --prefix server
npm install --prefix client
```

Copy `server/.env.example` to `server/.env` and fill it in:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | App database, for example `.../cloudsaver` |
| `MONGODB_URI_TEST` | **Separate** test database, named `cloudsaver_test` |
| `JWT_SECRET` | Random string of at least 32 bytes |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used only by the seed script |
| `DNS_SERVERS` | Optional, for example `8.8.8.8,1.1.1.1`, if your network cannot resolve Atlas addresses |

Generate a secret:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`.env` is ignored by Git and must never be committed.

## 6. Running the application

```sh
# create the first Admin (once)
npm run seed:admin --prefix server

# terminal 1: API on port 5000
npm start --prefix server

# terminal 2: client on http://localhost:5173
npm run dev --prefix client
```

**Try it**
1. Register an account (an Engineer) and add a resource with low usage, or upload `sample-resources.csv`.
2. Sign in as Admin, open **Rules**, add *usage below 10* and *unused for 14 days*, then click **Run evaluation**.
3. Sign in as the Engineer and click **Request action** in **Approvals**.
4. Sign in as Admin and approve or dismiss it. Check the **Dashboard**.

## 7. Screenshots

> Replace these with your own images in a `screenshots/` folder.

| | |
|---|---|
| ![Login](screenshots/login.png) | ![Dashboard](screenshots/dashboard.png) |
| ![Resources](screenshots/resources.png) | ![CSV upload errors](screenshots/csv-upload.png) |
| ![Rules](screenshots/rules.png) | ![Approvals](screenshots/approvals.png) |

Demo video: **[add link]**

## 8. Testing

```sh
npm test --prefix server -- --runInBand
npm run build --prefix client
```

**[Update the number]** tests across 11 suites cover authentication, role and ownership checks, resource CRUD, CSV edge cases, waste rules, the approval workflow, the dashboard, and security settings.

Tests run against `cloudsaver_test` only. The test helper refuses to run if the test URI matches the development database, because the tests clear their collections.

**Manual workflow checks:** registration and login, resource CRUD, CSV import and duplicate rejection, rule evaluation (run twice, no duplicates), request → approve and dismiss as the two roles, and dashboard totals.

## 9. AI development experience (Code0)

I used the Code0 VS Code extension for planning, writing, reviewing and debugging. My approach: ask for a plan first, read it, approve it, run the tests, then review what changed. I did not accept output I could not explain.

### Activities

**1. Planning the architecture.** I described CloudSaver to Code0 in Planned mode and received a six-phase plan. I reviewed it and asked for changes before approving: install commands in the allowed list, `.env` protection, and no way to register as Admin. *Verified:* the revised plan included each change before I approved it. *Outcome:* a phased build with the security rules fixed in advance.

**2. Debugging the Atlas connection.** Tests failed with `querySrv ECONNREFUSED` against Atlas. I ruled out the IP access list, then confirmed with my own `dns.resolveSrv` check that the lookup worked through `8.8.8.8` but not through my default DNS. Code0 then added an optional `DNS_SERVERS` setting. I also fixed a malformed database path in my own test URI. *Outcome:* all tests passing against a separate Atlas test database.

**3. Security review and hardening.** I asked Code0 to review the authentication phase. It found issues including bcrypt's 72-byte password limit, weak JWT secrets and no login throttling. It added a password byte-limit check, JWT secret validation, a login rate limiter, and authorization tests. *Verified:* the suite grew to 37 passing tests and the server rejected my old weak secret until I generated a strong one. *Outcome:* a hardened auth layer.

**4. Upgrading Mongoose to remove critical advisories.** `npm audit` reported two critical findings through Mongoose. Code0 identified the fix as Mongoose 9. I confirmed my Node version met its requirement before approving. One test failed afterwards because it read my real `JWT_SECRET`; I reviewed the explanation, approved a test-only fix, and confirmed it did not weaken the check. *Outcome:* both critical findings resolved; 20 moderate findings remain (see limitations).

**5. Reviewing resources and CSV import.** I asked Code0 to review that phase. It reported that engineers could edit each other's resources, that the creator field could be overwritten, and that CSV import accepted values like `0x10` and `2025-02-30` and created duplicates. I approved a fix plan covering ownership checks, whitelisted fields, strict validation and duplicate detection. *Verified:* the suite grew to 67 passing tests, and I uploaded the sample CSV twice to see the duplicate report in the UI. *Outcome:* ownership enforced on the server and row-level CSV errors.

### What I checked myself
- Ran the full test suite after each phase and after each fix
- Tested every workflow in the browser as both roles
- Found, during manual testing, that two rules on one resource double counted savings on the dashboard, and fixed the dashboard to count the largest saving per resource
- Read the changed files and can explain the request flow from route to database

I also used a separate AI assistant (Claude) for choosing the project idea, understanding output and planning my time. *[Edit this line to match what you actually did.]* My Code0 usage allowance ran out before the final review, so the later phases were verified by tests and manual testing.

## 10. Known limitations

- **No real cloud integration.** Data is entered by form or CSV.
- **Open registration.** Anyone can create an Engineer account, which is convenient for evaluation. Engineers cannot approve anything or change other people's resources. A production version would use admin invitations and email verification.
- **Email addresses are not verified**, and there is no password reset.
- **Duplicate detection** compares name and provider in application code. Two simultaneous requests could in theory both pass; a unique database index would close that gap.
- **Savings are estimates** based on percentages configured in rules, not billing data. "Resolved" means the action was approved, not that a cloud resource was actually changed.
- **One resource can have several recommendations** (one per matching rule); the dashboard counts only the largest saving per resource.
- **Login rate limiting is in memory**, so it suits a single server. Multiple servers would need a shared store.
- **20 moderate `npm audit` findings remain** in development tools (Jest and nodemon). Fixing them needs breaking upgrades.
- Deployed demo is not provided; run locally using the steps above.