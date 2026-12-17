# Wynn Group Sales Tracker — Design

Date: 2026-12-17 · Status: Approved by user

## Intent

Replace the monthly Google Sheet "แบบบันทึกการประชุมติดตามยอดขาย" (Sales Follow-up Minutes) with a web app.
Today someone assembles the sheet by hand before every monthly sales meeting. The app should let each
Sale Engineer keep their own jobs current, so the meeting (and management at any time) reads live
numbers instead of a hand-built sheet.

Source sheet: https://docs.google.com/spreadsheets/d/1_e3C_Zmmtw71gEW0zv808yBnjCG46WID
Tabs: meeting minutes (5 sections) + PO ledgers per company (WYNN, SMOR, SCC, MOTO).

## Goals

- Two roles: **Management** (sees everything, all companies, can open any Sale Eng.'s dashboard)
  and **Sale Engineer** (sees only jobs/quotations/issues they own).
- Dashboards per role; Management overview + "view as" any Sale Eng.
- Job detail covering Sales & Margin, Timeline, Forecast, Cash Flow.
- Per-user in-app notifications (late jobs, due soon, etc.).
- Light and dark themes with a toggle (+ "system").
- Visual style modelled on https://merchant-retail.reui.io/home (sidebar app shell, KPI cards with
  inline mini charts, dense tables), designed with the ui-ux-pro-max skill.
- Stack: Next.js (App Router) for UI and API; MySQL database.

## Non-goals (v1)

- Email / LINE notifications (in-app only; can be added later).
- Two-way sync with Google Sheets. The sheet is imported **once** as seed data; after that the app is
  the source of truth.
- Accounting/ERP integration, document/file attachments, multi-currency (THB only).

## Anti-goals

- A Sale Engineer must never be able to read another person's jobs, including by calling the API
  directly. Role scoping is enforced on the server for every query, not just hidden in the UI.
- Pages that show empty Margin / Cash Flow because data has nowhere to live — every number a page
  shows must have a field where someone enters it.

## Data model (MySQL via Prisma)

- **User**: name, initials (PT, CS, JN, CP, RP, PP, NS…), email, password hash, role
  (MANAGEMENT | SALE_ENGINEER), theme preference, active flag.
- **Company**: Wynn Seger, Smor, SCC, Moto Food (code, name, Thai legal name).
- **Target**: company × year (× optional month) → target amount. Seed: 2026 annual targets
  Wynn 30M, Smor 25M, SCC 10M, Moto 35M.
- **Customer**: name (normalise G-TEC/G-Tec/G-TEKT, INABA/Inaba/Thai Inaba, Eurofin/Eurofins).
- **Job** (= a PO / order): company, customer, owner (User), PO number, title/description,
  PO date, value (ex-VAT), VAT, **cost** (for margin), status
  (NEW | IN_PROGRESS | DELIVERED | BILLED | PAID | CANCELLED), progress %, start date, due date
  (delivery), completed date, status note (free text, like the sheet's สถานะ column), urgent flag.
  Margin = value − cost; margin % = margin / value.
- **Milestone** (Timeline): job, name, planned date, actual date, done flag.
- **BillingInstallment** (Cash Flow): job, label (e.g. "Down 50%"), amount, invoice date,
  due date, paid date, status (PLANNED | INVOICED | PAID). Cash-flow chart = expected (due date)
  vs actual (paid date) inflow by month.
- **Quotation**: company, customer, owner, quote number, title, value, expected close date,
  probability %, status (OPEN | WON | LOST), follow-up note, linked Job when won.
  Forecast = Σ value × probability for OPEN quotations by expected-close month, plus remaining
  unbilled value of open jobs.
- **Issue** (Key Issues & Action Plan): company (or ALL), customer, owner, topic, problem,
  agreed solution, due date, status text, resolved flag.
- **Notification**: user, type, title, message, link, entity ref, read flag, createdAt; unique
  per (user, type, entity, day) to avoid duplicates.

## Seed / import

One-time import script reads the sheet's CSV exports (saved into `data/seed/`):
- Company tabs → Jobs (value, VAT, PO date, customer). Owner taken from the meeting tab where the
  PO number matches; unmatched jobs get no owner and appear in an "Unassigned" list that
  Management assigns.
- Meeting tab §2 order rows → status note, due date, owner; §3.1 → Quotations; §4 → progress %;
  §5 → Issues.
- Cost, milestones and billing installments do not exist in the sheet: left empty; UI shows
  "add cost" / "add installment" prompts. Users are created for each initials code with a default
  password that must be changed.

## Screens

App shell: collapsible left sidebar (logo/company switcher, nav, user menu at bottom), top bar with
breadcrumb, primary action ("New Job"), theme toggle, notification bell with unread count.

1. **Home / Dashboard**
   - Sale Eng.: own KPIs — sales this year vs personal share, open jobs, late jobs, margin %,
     pipeline (weighted), cash expected next 30 days; my due-soon list; my quotations.
   - Management: group KPIs — sales vs target per company (progress bars, % achieved, status
     ตามแผน / ต้องเร่งรัด / ต่ำกว่าเป้า), monthly sales trend, margin by company, pipeline &
     forecast, cash-flow next 3 months, leaderboard per Sale Eng.; "View as" selector to open any
     Sale Eng.'s dashboard.
2. **Jobs** — filterable table (company, owner, status, month, search); job detail page with tabs:
   Overview (Sales & Margin), Timeline (milestones, Gantt bar), Billing / Cash Flow, Notes.
3. **Quotations** — table + pipeline by stage; mark Won → creates Job.
4. **Timeline** — Gantt of jobs (start → due) with today line, late in red.
5. **Forecast** — monthly forecast (weighted pipeline + scheduled billing) vs target.
6. **Cash Flow** — expected vs received by month; overdue receivables list.
7. **Issues & Actions** — meeting issues with owner, due date, status.
8. **Meeting Report** — the sheet's 5 sections regenerated for a chosen month (printable).
9. **Notifications** — full list, mark read.
10. **Settings** (Management only) — users & roles, companies, targets. Profile page for everyone
    (password, theme).

## Notifications (in-app)

Generated on login/page load (throttled) and by a daily job endpoint:
| Type | Rule | Recipients |
|---|---|---|
| JOB_OVERDUE | due date passed, status not DELIVERED/BILLED/PAID/CANCELLED | owner + Management |
| JOB_DUE_SOON | due within 7 days | owner |
| BILLING_DUE_SOON | installment due within 7 days, not paid | owner |
| PAYMENT_OVERDUE | installment due date passed, not paid | owner + Management |
| QUOTE_PAST_CLOSE | OPEN quotation past expected close | owner |
| ISSUE_DUE | issue due within 3 days or overdue, unresolved | owner |
| BELOW_TARGET | company achievement < 50% of time-prorated target | Management |

## Auth & access

- Credentials login (email + password, bcrypt), session via signed HTTP-only cookie (Auth.js /
  NextAuth credentials or a small JWT session — builder's call).
- Every data access goes through a scoping helper: Management → all rows; Sale Eng. → rows where
  owner = self. Management "view as" passes a user id that only Management may set.

## Look & feel

- Reference: reui merchant-retail — neutral zinc surfaces, rounded-xl cards with subtle borders,
  KPI value + small label + mini chart, status pills (green/amber/red), compact tables.
- Light and dark themes via CSS variables (shadcn/ui tokens) + next-themes; toggle Light / Dark /
  System, persisted per user.
- Thai + English labels as in the sheet (Thai primary, technical terms in English). Font with good
  Thai support (e.g. IBM Plex Sans Thai / Noto Sans Thai). Numbers in THB with thousands separators;
  dates shown in Gregorian (sheet uses 2026).
- Responsive down to tablet; mobile usable for viewing.

## Approaches considered

1. **Next.js full-stack (App Router, Server Components + Route Handlers/Server Actions) + Prisma +
   MySQL** — chosen. One codebase as the user specified; server-side scoping is natural.
2. Next.js frontend + separate API (Express/Nest) — rejected: user asked for Next.js for both; adds
   a second deployable with no benefit at this size.
3. Keep Google Sheets as the database, app as a viewer — rejected: user specified MySQL, and
   per-user permissions on a shared sheet can't be enforced.

## Decided by the user

- Two roles, scoping as above; Management can view each Sale Eng.'s dashboard.
- Next.js front and back end, MySQL.
- Light/dark switchable; per-person notifications (late, due soon, etc.).
- Data entered in the app; sheet imported as starting data (accepted with the design).

## Left to the builder (my calls)

- UI kit: Tailwind CSS + shadcn/ui; charts: Recharts; icons: lucide-react.
- ORM: Prisma; validation: zod.
- MySQL: none installed on this machine — install MySQL Community Server 8 locally for development
  unless the user supplies a server; connection via `DATABASE_URL` in `.env`.
- Exact KPI card arrangement, chart types, and page copy.
- Customer name normalisation rules during import.
