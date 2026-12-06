# CarbonFlow

Carbon credit evidence readiness and revenue operations. CarbonFlow does not verify, issue, deliver or trade credits.

## Run locally (Windows, macOS or Linux)

Install Node.js 24+. Extract the ZIP, open a terminal in the folder containing package.json, and run:

```sh
npm start
```

Open http://localhost:3000 and click **Explore the workspace**. No npm install, API keys, or account is required for the local demo. For a private local workspace, choose **Sign in → Create account**. SQLite and private uploads live under .storage/. Never publish that directory or your .env file.

```sh
npm run check
npm test
npm run build
```

The build contains a bundled server worker. The local application uses the same engine and handlers as the Worker; Node supplies SQLite and private filesystem storage. The hosted configuration uses a Cloudflare Worker, D1 and private R2 via ChatGPT Sites, with host-managed ChatGPT sign-in. Public demo sessions are isolated on both runtimes. The app uses no paid runtime dependencies for the manual workflow.

## Judge walkthrough

See demo/DEMO.md for a two-to-three-minute script. The demo opens at $150,000 projected gross sales, 10,000 forecast units, 8,000 evidence-complete forecast units, $30,000 evidence-flagged projected sales and a 1,000-unit modeled buyer shortfall. Use the seven sample sources in demo/. Make a corrective task from the calibration finding, then upload the fictional calibration PDF. Confirm its coverage starts 2026-10-15 and ends 2026-12-31, with expiry 2026-12-31. Accept it as an owner. The task resolves, flagged sales and shortfall drop to zero, and the base gross projection does not change. Export the draft PDF under Reports. Reset isolated data from Settings.

## Source map

- src/engine.mjs: readiness rules, stable findings, exposure, dated buyer allocation.
- src/worker.mjs: authentication, ownership, routes, upload, evidence approval, automated notification and callback.
- src/records.mjs: input validation, file signature verification, CSV parsing.
- src/store.mjs: sessions, local password hashing, scoped storage and compare-and-swap workspace writes.
- src/report.mjs: generated PDF and receipt forecast.
- src/integrations.mjs: OpenAI Responses API and Make.com.
- migrations/: local SQLite DDL; drizzle/: matching hosted D1 deployment migrations.
- public/: original responsive interface; demo/: labeled fictional inputs.
- tests/: deterministic and end-to-end local HTTP verification.

## OpenAI

Set OPENAI_API_KEY and optionally OPENAI_MODEL in the environment; see .env.example. Never place keys in the client, Git, or the public demo. For hosted settings use server-side secrets. An explicit extraction click sends the document to the Responses API with Structured Outputs and store=false. Unknown fields must remain null. Extraction cannot confirm, approve or change anything by itself. An API failure leaves manual confirmation available. Public demos have AI disabled by default; set ALLOW_DEMO_AI=true only for a limited judging period if appropriate. Optionally use AI_ALLOWED_EMAILS to allowlist signed-in users.

## Make.com

See MAKE.md for setup. A webhook reaching Make does not prove that email was sent. A separate authenticated callback records the external result. Public demo workspaces cannot initiate email. The real service requires a configured account, webhook, recipient allowlist and HTTPS app origin.

## Verification and limits

Local syntax, production bundle, 10 finance/evidence/validation tests and one branched HTTP integration test passed. The test documents confirmation, approval, isolation, audit changes, persistence after login and report download. The test callback is a fixture, not proof of a live Make execution. OpenAI and external notification delivery cannot be claimed without provider credentials and a live test. Single-owner permissions, USD forecasting, manually entered delivered quantities, no actual issuance/payment ledger, no password reset in the local edition, and no registry connections. The demo checklist is illustrative, not a crediting methodology.
