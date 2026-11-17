# Web iteration 1 — Phase 3b (full parity with the mobile app)

## Implemented (/app/frontend/src)
- lib/: api.js (same fetch client as mobile/src/api.ts, in-memory Bearer token, 401 → lock), format.js, receipt.js (waUrl, reminder/receipt text + HTML, printHtml via hidden iframe, downloadFile), exportExcel.js (GET /api/export.xlsx blob download), queryClient.js (+useSettings), auth.jsx (status/setup/login, relock: hidden >60 s or 60 s inactivity), toast.jsx, nav.js (useGoBack with fallback).
- components/app/: Layout (sidebar lg+, bottom tabs <lg), PinLock (keypad + keyboard), Primitives (Button variants, Spinner, WhatsAppIcon, EmptyState, SectionTitle), Field, DateField (prev/next + native date picker), Sheet (Radix dialog; bottom sheet on phone), ConfirmModal, FormScreen, EventRow, CreditCard (+CreditsTableHead; card on phone / table row md+, single DOM), CreditParts, ReceiptDialog, ClientPicker, ErrorBoundary.
- pages/: Home, Clients, ClientDetail, History, Reminders, Settings, ChangePin, ClientForm, CreditForm, AdvanceForm.

## Mobile → web mapping
- (tabs)/index → `/`; (tabs)/clients → `/clients`; (tabs)/historique → `/historique`; client/[id] → `/clients/:id`.
- client-form → `/clients/nouveau` (`?from=picker`) and `/clients/:id/modifier`.
- credit-form → `/credit?clientId&creditId`; advance-form → `/avance?clientId&creditId`.
- reminders → `/rappels` (nav item); settings → `/parametres` (nav item; stays on the page after saving); change-pin → `/parametres/code-pin`.
- Linking.openURL → window.open(_blank); expo-clipboard → navigator.clipboard (execCommand fallback); expo-print → iframe print; AppState → visibilitychange.
- Mobile bottom bar (Paiement global / Nouveau crédit) is placed inline in the client summary area.

## Dependencies
- @tanstack/react-query (yarn).
- Google Fonts: Plus Jakarta Sans and Space Grotesk, imported in index.css.
- public/index.html: lang=fr, title « WMarket Crédits ».

## Verified (Playwright, real DB untouched except TEST_ data, all cleaned)
- PIN 1234 unlock; 11 clients, total 3 598 DT; dashboard matches the backend.
- TEST_ client: credit 1050 + avance 400 → 650; avance 250 → 400.
- Global payment 500 over 2 credits: −400 on the oldest, −100 on the newer one; over-payment rejected.
- WhatsApp URL 21622123456; reminded event logged.
- Receipt: print HTML, copy text.
- Excel download (.xlsx, 8 KB); settings validation and save (restored).
- PIN changed to 5678 and back to 1234.
- Grouped reminders flow; inactivity re-lock; delete client via the confirm dialog.

## Known / deferred
- The receipt "PDF" uses the browser print dialog (Save as PDF); no direct PDF file generation.
- credits_count from GET /clients is always 0 (backend), so it is not displayed.
