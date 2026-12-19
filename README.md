# Kulfi Franchise Management
Development version 31 · 19 December 2026

Open Kulfi_Review.html in a browser to explore the September–November 2026 demo. The optional Kulfi_Demo.sqlite database can be generated locally using the steps below. It contains no hosted accounts or sessions. The hosted development import uses separate disabled demo staff and prefixed product names.

## Live deployment (own Cloudflare account)
https://kulfi-franchise-manager.kulfi-shop.workers.dev runs on Cloudflare Workers with the D1 database `kulfi` (APAC). Config is in `Kulfi/wrangler.toml`; it runs in `KULFI_AUTH_MODE=standalone`, so no ChatGPT Sites identity is needed and first owner setup requires the private `?setup=<KULFI_SETUP_TOKEN>` link.

```sh
cd Kulfi
npx wrangler login           # once per machine
npm run db:migrate           # apply new D1 migrations (0001-0008 already applied; never 0009 demo data)
npm run deploy               # build and deploy the Worker
```

Secrets `KULFI_AUTH_PEPPER` and `KULFI_SETUP_TOKEN` live in Cloudflare (`npx wrangler secret put <NAME>`), never in Git. Never change the pepper after the owner exists: every password depends on it.

## Run the application
Use Node.js 24 and npm 11. From the extracted project folder run

```sh
cd Kulfi
npm ci
npm run build
npm run preview
```

Visit http://127.0.0.1:5173 and create a test owner. The local simulator starts empty and loses changes when stopped. It does not connect to the hosted database. Use test details only.

## Verify the sample data
From Kulfi, after installing dependencies and building, run these checks separately from the preview.

```sh
npm test
npm run test:d1
node tests/verify-dev.mjs
```

The last command applies the sample migration to a temporary local D1 instance and prints report totals in paise. Expected sales are 38140000 and net profit is 9772900 across 182 sessions. It does not populate the preview. Keep both project folders together for this check.

## Project layout

- Kulfi contains editable web and Worker sources, shared packages, D1 schema, documentation, tests and compiled output. The README and development notes describe earlier milestones as well.
- kulfi-site contains the hosted deployment source at commit ebcaa00d46a1a32ec4abaad939ca237c8f4a62f9 and its built Worker. Its hosting manifest identifies the existing development site. Use a separate site identity and bindings for a new deployment.
- The first eight migrations define the database. Migration 0009 is a development-only sample import scoped to the existing demo franchise. Exclude it and its journal entry from a new production deployment.
- The optional generator tests/review-dec19.mjs runs from Kulfi and writes synthetic JSON in the parent folder. Run verify.py from that parent folder to regenerate the review files. The development utility load-demo.py rewrites the seed migration and journal for version 29. Use it only in a disposable copy.
- Runtime secrets, hosted database contents, Git history, installed dependencies and temporary test output are excluded. Supply deployment secrets separately.
