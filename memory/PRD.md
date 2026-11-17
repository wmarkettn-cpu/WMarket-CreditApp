# PRD — WMarket Crédits

## Original problem statement
Expo (React Native) mobile app + FastAPI + MongoDB. All UI in French, currency TND ("1 050 DT", 3 decimals max).
Shop owner (single user) of the "WMarket" shop manages customer credits: clients, items bought on credit, advances (partial payments), and full history.

## Phases
- **Phase 1: MVP core loop. DONE (2026-11)**: PIN lock, clients, credits per article, advances, Paiement global, client global balance, history, home summary.
- **Phase 2: DONE (2026-11)**: WhatsApp reminder, shareable receipt (PDF + text), D17 payment info, settings, dashboard.
- **Phase 3a: DONE (2026-11)**: Rappels groupés, Changer le PIN, Export Excel.
  - Rappels groupés: clients whose oldest unpaid credit is older than 30 days; sequential WhatsApp flow; last_reminder_at stored and shown on the client page; "Sans téléphone" section.
  - Changer le PIN: current/new/confirm; wrong attempts count toward the lockout.
  - Export Excel: `GET /api/export.xlsx` built with openpyxl, sheets Crédits / Avances / Clients with TOTAL rows, file WMarket_Credits_AAAA-MM-JJ.xlsx; shared on mobile with expo-file-system + expo-sharing, downloaded on web.
  - Toast moved to the top, below the header.
- **Phase 3b: DONE (2026-11)**: React web version in `/app/frontend` (same backend, same `/api` endpoints, French UI, DT).
  - Desktop sidebar (Accueil, Clients, Historique, Rappels, Paramètres, Verrouiller); bottom tab bar on phone browsers.
  - Routes: `/`, `/clients`, `/clients/nouveau`, `/clients/:id`, `/clients/:id/modifier`, `/credit?clientId&creditId`, `/avance?clientId&creditId`, `/historique`, `/rappels`, `/parametres`, `/parametres/code-pin`.
  - PIN pad (clicks or keyboard); token kept in memory only; re-locks after 1 min hidden tab or 1 min inactivity.
  - Clients and credits shown as tables on desktop, cards on phone.
  - WhatsApp opens `https://wa.me/216XXXXXXXX?text=…` in a new tab.
  - Reçu: print dialog (« Enregistrer au format PDF »), WhatsApp text, copy to clipboard, Web Share.
  - Excel: downloads the backend `.xlsx`.
  - Rappels groupés: one WhatsApp tab per client, then « Suivant ».
  - Web memory: `/app/memory/web/`.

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
- P2: import from the existing Excel file; WhatsApp Business API for automatic bulk sending.
- Tests: iteration_3 (Phase 3a) passed; pytest 49/49 (tests/conftest.py cleans leftover TEST_ events).
