# PRD — WMarket Crédits

## Original problem statement
Expo (React Native) mobile app + FastAPI + MongoDB. All UI in French, currency TND ("1 050 DT", 3 decimals max).
Shop owner (single user) of the "WMarket" shop manages customer credits: clients, items bought on credit, advances (partial payments), and full history.

## Phases
- **Phase 1: MVP core loop. DONE (2026-11)**: PIN lock, clients, credits per article, advances, Paiement global, client global balance, history, home summary.
- **Phase 2: DONE (2026-11)**: WhatsApp reminder, shareable receipt (PDF + text), D17 payment info, settings, dashboard.
- **Phase 3 (later)**: Web version mirroring the mobile app (separate specialist).

## User persona
See /app/memory/product/user.md. Tunisian shop owner (shoes, electronics, perfumes, snacks), French-speaking, previously used Excel (Client / Article / prix / Avance / Reste), sole user.

## Architecture
- Backend `/app/backend/server.py` (FastAPI, Motor). Amounts are stored as integer millimes and returned in DT.
  - Collections:
    - `settings`: `_id: "owner"` holds the PIN bcrypt hash and lockout state; `_id: "shop"` holds shop_name and d17_number.
    - `clients`, `credits`, `advances`, and `events` (audit log).
  - Auth: `/api/auth/status|setup|login` returns a JWT (Bearer). 5 wrong PINs lock login for 5 min. The app re-locks on launch and after 60 s in the background.
  - Endpoints:
    - Clients: CRUD + search, client detail.
    - Credits: CRUD.
    - Advances: add/delete; global-payment (oldest credits first).
    - History: client events and global events.
    - Settings: `GET/PUT /api/settings`.
    - Dashboard: `GET /api/dashboard?today=YYYY-MM-DD` (400 on an invalid date).
      - Returns total_reste, clients_with_debt, month_collections, monthly (last 6 months, by advance date), top_debtors (5), recent_events.
- Mobile `/app/mobile` (expo-router):
  - Screens: a PIN gate, tabs (Accueil / Clients / Historique; NativeTabs on iOS 26+), `client/[id]`, and modal screens client-form, credit-form, advance-form, settings.
  - Phase 2 code:
    - `src/receipt.ts` builds the wa.me number (216 + 8 digits), the reminder text, the receipt text and the receipt HTML.
    - `src/components/ReceiptSheet.tsx` offers: PDF (expo-print + expo-sharing; print dialog on web), WhatsApp text, copy (expo-clipboard) and native share.

## Implemented
- Phase 1 (2026-11):
  - PIN set/unlock and lockout.
  - Clients CRUD, search, sorted by reste.
  - Credits with initial advance; edit/delete.
  - Advances, with an error when an advance is above the reste; Paiement global split across the oldest credits.
  - Client totals and history; global history.
- Phase 2 (2026-11):
  - Settings screen (gear on home): shop name and D17 number. The home title uses the shop name.
  - Rappel WhatsApp: disabled with a hint when the client has no phone or nothing to pay.
  - Reçu:
    - PDF + WhatsApp text + copy + share.
    - Totals match the client page.
  - Dashboard: encaissé ce mois, débiteurs, top 5 (tap → client), 6-month bar chart.
  - Toast moved to the bottom (it no longer hides the client header).
- Tests:
  - Backend: 31/31 pytest, run serially with `-n 0`.
  - UI: iteration_1 (Phase 1) and iteration_2 (Phase 2 + Phase 1 regression) all passed.

## Data policy (IMPORTANT)
- The owner has entered REAL client data in the app. Never wipe collections.
- Tests must only use clients prefixed `TEST_` and delete only those, by id.
- Never reset the PIN.

## Backlog
- P1: Phase 3 web version.
- P2: grouped reminders (all clients overdue > 30 days), in-app PIN change, Excel/CSV export, import from the existing Excel file.
- P2 (cosmetic): the toast briefly overlaps the first credit card's "Avance" button.
