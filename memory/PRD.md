# PRD — WMarket Crédits

## Original problem statement
Expo (React Native) mobile app + FastAPI + MongoDB. All UI in French, currency TND ("1 050 DT", 3 decimals max).
Shop owner (single user) of the "WMarket" shop manages customer credits: clients, items bought on credit, advances (partial payments), and full history.

## Phases
- **Phase 1: MVP core loop. DONE (2026-09)**: PIN lock, clients, credits per article, advances, Paiement global, client global balance, history, home summary.
- **Phase 2 (next)**: WhatsApp reminder to the client with the remaining balance, shareable receipt, dashboard (total outstanding credits, collections this month).
- **Phase 3 (later)**: Web version mirroring the mobile app (separate specialist).

## User persona
See /app/memory/product/user.md. Tunisian shop owner (shoes, electronics, perfumes, snacks), French-speaking, previously used Excel (Client / Article / prix / Avance / Reste), sole user.

## Architecture
- Backend `/app/backend/server.py` (FastAPI, Motor). Amounts are stored as integer millimes and returned in DT.
  - Collections: settings (owner PIN bcrypt hash, failed attempts / lockout), clients, credits, advances, events (audit log).
  - Auth: `/api/auth/status|setup|login` returns a JWT (30 days, Bearer). 5 wrong PINs lock login for 5 min. The client re-locks on every launch and after 60 s in the background.
  - Endpoints: dashboard, clients CRUD + search, client detail with credits/advances, credits CRUD, advances add/delete, global-payment (oldest credits first: date, then created_at), client events, global events.
- Mobile `/app/mobile`: expo-router. A PIN gate in the root layout, tabs (Accueil / Clients / Historique; NativeTabs on iOS 26+), `client/[id]`, modal forms (client-form, credit-form, advance-form). Uses react-query, theme tokens in src/theme.ts, and the SpaceGrotesk + Plus Jakarta Sans fonts.

## Implemented (2026-09)
- Set PIN with a confirm step, unlock with a custom keypad, shake + "PIN incorrect" on a wrong PIN, lockout.
- Clients: list sorted by most owed, search by name/phone, add/edit/delete (with confirmation sheet).
- Credits: article, prix, date (day stepper), optional initial advance, live reste preview. Edit (price can't go below the amount already paid) and delete.
- Advances on a credit: amount, date, note, "Tout payer" shortcut, error when the amount is above the reste. Individual advances can be deleted.
- Paiement global: allocation preview, split across the oldest unpaid credits.
- Client header: reste total, total achats, total avancé. Client history tab. Global Historique grouped by day.
- Home: total reste, number of clients with credit, quick actions, recent activity.
- Tested: backend 12 pytest tests (/app/backend/tests/test_wmarket_api.py) and the full UI acceptance flow (iteration_1).

## Backlog
- P1 (Phase 2): WhatsApp reminder (wa.me deep link with the balance), shareable receipt (image/PDF), dashboard stats (collections this month).
- P2: in-app PIN change, data export to Excel/CSV, client import from the existing Excel file.
- P2: Phase 3 web version.
