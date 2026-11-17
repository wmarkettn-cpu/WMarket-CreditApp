# Web commit log

## Iteration 1 — Phase 3b: full React web version (parity with mobile)
- **Commit**: dc8d4e9624a570278f92f77be4886b78103ffcfe (base HEAD at build time; web changes are in the working tree / next auto-commit)
- **Date**: 2026-11-17 17:02 UTC
- **Changes**: PIN gate with re-lock (hidden tab / inactivity); dashboard; clients table + search; client detail (credits table, advances, receipt, WhatsApp reminder, global payment); credit/advance/client forms; history; grouped reminders; settings (shop, D17, Excel export, change PIN, lock).
- **Files modified**: frontend/src/App.js, App.css, index.css, public/index.html, src/lib/*, src/components/app/*, src/pages/*, package.json (yarn add @tanstack/react-query)
- **Mobile files referenced**: mobile/app/**/*.tsx, mobile/src/{api,auth,format,receipt,export,settings,types,toast,theme,query-client}.ts(x), mobile/src/components/*
