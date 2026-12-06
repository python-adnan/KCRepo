# CarbonFlow — actual source code
Version 8, published 6 December 2026. Source commit: 71061f89b5106cb1fa843487f0f3db4df21c6aa7.

## Backend files
- src/worker.mjs: HTTP API, authentication, validation, upload and review routes, settings and reports.
- src/store.mjs: database operations and authenticated sessions.
- src/secrets.mjs: encrypted workspace API key storage, using AES-GCM.
- src/integrations.mjs: OpenAI Responses API and optional Make.com webhooks.
- src/engine.mjs: revenue forecasting, evidence checks, findings and corrective actions.
- src/records.mjs: record validation, CSV import and pricing.
- src/office.mjs: XLSX and DOCX parsing.
- src/report.mjs, src/pdf-fonts.mjs: PDF report generation.
- migrations/ and drizzle/: database schemas and migrations.
- scripts/local.mjs: local HTTP server, SQLite and local private file storage.
- scripts/build.mjs: production Worker build.
- tests/: automated tests; demo/ and tests/fixtures/ contain fictional test inputs, not production records.
- public/: actual frontend assets included so the full backend can be started and tested locally.

## Run locally
1. Install Node.js 24 or newer.
2. Open a terminal in the extracted CarbonFlow folder.
3. Copy .env.example to .env (Windows PowerShell: Copy-Item .env.example .env).
4. To enable saving OpenAI keys through the Settings screen, generate a new encryption key: node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
5. Set CF_SECRET_KEY in .env to the generated 64-character hexadecimal value. Keep this key private and retain it for future database access.
6. Run npm start. Browse http://localhost:3000. Register a new local account.
7. Open Settings > Integrations, save and test your OpenAI key. A funded API account and network access are required.
8. Run npm test for the automated test suite; run npm run build for the deployable Worker.

The local server automatically creates an empty SQLite database and upload directory under .storage. The production website uses cloud D1 and R2; production database contents, uploaded customer documents, login credentials and API keys are intentionally excluded. The hosted Site configuration is supplied for reference; an independently hosted deployment requires its own bindings and secrets. Make.com requires your own authorized webhook configuration (see MAKE.md). Supabase is not connected in this release.
