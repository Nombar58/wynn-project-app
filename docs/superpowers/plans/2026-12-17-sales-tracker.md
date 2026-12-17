# Wynn Group Sales Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Next.js + MySQL web app that replaces the monthly sales follow-up sheet, with Management and Sale Engineer roles, dashboards, job detail (sales & margin, timeline, forecast, cash flow), in-app notifications and light/dark themes.

**Architecture:** One Next.js 15 App Router app. Server Components read data through a single scoping layer (`lib/scope.ts`) so a Sale Engineer can only ever load their own rows; mutations are Server Actions validated with zod. Pure business math (margin, achievement, forecast, cash flow, notification rules) lives in framework-free modules under `lib/domain/` and is unit-tested with Vitest.

**Tech Stack:** Next.js 15 (App Router, TypeScript), Prisma 6 + MySQL 8, Tailwind CSS 4 + shadcn/ui, next-themes, Recharts, lucide-react, zod, bcryptjs, jose (JWT session cookie), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-sales-tracker-design.md`

## Global Constraints

- Roles: `MANAGEMENT`, `SALE_ENGINEER`. Server-side scoping on every read and write.
- Currency THB, values stored ex-VAT as `Decimal(14,2)`; VAT 7%.
- Companies (code → name): `WYNN` Wynn Seger, `SMOR` Smor, `SCC` SCC, `MOTO` Moto Food.
- 2026 annual targets: WYNN 30,000,000 · SMOR 25,000,000 · SCC 10,000,000 · MOTO 35,000,000.
- Achievement status labels: ≥ 100% of prorated target → `ตามแผน`; 50–99% → `ต้องเร่งรัด`; < 50% → `ต่ำกว่าเป้า`.
- Sale Eng. initials seeded: PT, CS, JN, CP, RP, PP, NS. Default password `changeme123`, `mustChangePassword = true`.
- Themes: Light / Dark / System via next-themes `class` strategy; preference also saved on User.
- Font: `IBM Plex Sans Thai` (Google Fonts via next/font). Dates displayed `d MMM yyyy` Gregorian.
- Visual reference: merchant-retail.reui.io — sidebar shell, rounded-xl bordered cards, KPI + mini chart, status pills.
- Notifications in-app only.

## Review Focus

1. A Sale Eng. opening `/jobs/<id>` of someone else's job (or calling its Server Action) must get 404, not the data — test in Task 4 and Task 7.
2. Job with value 0 or no cost: margin % shows "—", never `NaN`/`Infinity` — test in Task 2.
3. Same PO number used twice (WYNN tab has `4101582015` for both TUF and TUM; PO numbers with trailing spaces) — import must not dedupe on PO alone and must trim — test in Task 3.
4. Sheet rows with blank date (SCC `INK-FC20260126-00300`) — import keeps the row with `poDate = null` — test in Task 3.
5. Management "view as" with a non-Management session must be ignored (falls back to self) — test in Task 4.

---

## File Structure

```
prisma/schema.prisma            data model
prisma/seed.ts                  runs importer + creates users/targets
data/seed/*.csv                 sheet exports (meeting, wynn, smor, scc, moto)
lib/db.ts                       Prisma client singleton
lib/domain/money.ts             parseThb, formatThb, pct
lib/domain/metrics.ts           margin, achievement, forecast, cashflow
lib/domain/notify-rules.ts      pure notification rule evaluation
lib/import/parse-sheet.ts       CSV → typed records
lib/auth/session.ts             JWT cookie create/read/destroy
lib/auth/password.ts            bcrypt hash/verify
lib/scope.ts                    viewer + where-builders per entity
lib/notifications.ts            generate + persist notifications (DB side)
app/(auth)/login/page.tsx
app/(app)/layout.tsx            shell: sidebar, topbar, theme toggle, bell
app/(app)/page.tsx              dashboard (role-aware, ?as=userId)
app/(app)/jobs/…, quotations/…, timeline/, forecast/, cashflow/, issues/, report/, notifications/, settings/…
components/shell/*, components/charts/*, components/ui/* (shadcn)
tests/**/*.test.ts
```

---

### Task 1: Project scaffold, MySQL, Prisma schema

**Files:** Create: project root via create-next-app, `prisma/schema.prisma`, `lib/db.ts`, `.env`, `.env.example`, `vitest.config.ts`, `.gitignore`

**Interfaces:**
- Produces: Prisma models `User, Company, Target, Customer, Job, Milestone, BillingInstallment, Quotation, Issue, Notification`; enums `Role {MANAGEMENT SALE_ENGINEER}`, `JobStatus {NEW IN_PROGRESS DELIVERED BILLED PAID CANCELLED}`, `InstallmentStatus {PLANNED INVOICED PAID}`, `QuoteStatus {OPEN WON LOST}`; `prisma` export from `lib/db.ts`.

- [ ] **Step 1:** `git init`; `npx create-next-app@15 . --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*"`; install deps listed in Tech Stack; `npx shadcn@latest init` (neutral base color, CSS variables).
- [ ] **Step 2:** Install MySQL 8 Community (`winget install Oracle.MySQL`), create DB `wynn_sales` and user; write `DATABASE_URL` to `.env`, a placeholder copy to `.env.example`; add `SESSION_SECRET`.
- [ ] **Step 3:** Write schema per spec "Data model". Key constraints: `Job` unique on `(companyId, poNumber, customerId, poDate)` — NOT poNumber alone; `Job.ownerId` nullable; `Job.cost Decimal?`; `Notification` unique on `(userId, type, entityId, dayKey)` where `dayKey` is `YYYY-MM-DD` string; `Target` unique on `(companyId, year, month)` with `month Int?`; `Issue.companyId` nullable (= ALL).
- [ ] **Step 4:** `npx prisma migrate dev -n init` → Expected: migration applied, client generated.
- [ ] **Step 5:** Add `vitest` with `test` script; `npm run build` passes. Commit "scaffold app and schema".

### Task 2: Domain math

**Files:** Create `lib/domain/money.ts`, `lib/domain/metrics.ts`; Test `tests/domain/metrics.test.ts`, `tests/domain/money.test.ts`

**Interfaces:**
- Produces:
  - `parseThb(s: string): number | null` — handles `"  1,684,200.00 "`, `"-3,277,240.00"`, `"  -   "` → null
  - `formatThb(n: number, opts?: {compact?: boolean}): string` — `฿1,684,200` / `฿1.68M`
  - `marginOf(value: number, cost: number | null): {margin: number | null; marginPct: number | null}`
  - `prorated(target: number, asOf: Date, year: number): number` — target × elapsed fraction of year
  - `achievementStatus(actual: number, proratedTarget: number): 'ตามแผน' | 'ต้องเร่งรัด' | 'ต่ำกว่าเป้า'`
  - `weightedPipeline(quotes: {value: number; probability: number; expectedClose: Date | null; status: string}[]): Map<string /*YYYY-MM*/, number>` — OPEN only
  - `cashflowByMonth(inst: {amount: number; dueDate: Date | null; paidDate: Date | null}[]): {month: string; expected: number; received: number}[]` sorted by month

- [ ] **Step 1: tests**
```ts
expect(parseThb('  1,684,200.00 ')).toBe(1684200)
expect(parseThb('  -   ')).toBeNull()
expect(marginOf(0, 0)).toEqual({ margin: 0, marginPct: null })
expect(marginOf(1000, null)).toEqual({ margin: null, marginPct: null })
expect(marginOf(1000, 750).marginPct).toBeCloseTo(0.25)
expect(achievementStatus(110.92, 100)).toBe('ตามแผน')
expect(achievementStatus(57.45, 100)).toBe('ต้องเร่งรัด')
expect(achievementStatus(17.05, 100)).toBe('ต่ำกว่าเป้า')
expect(weightedPipeline([{value:5_400_000,probability:40,expectedClose:new Date('2026-12-31'),status:'OPEN'},{value:1,probability:100,expectedClose:new Date('2026-12-01'),status:'WON'}]).get('2026-12')).toBe(2_160_000)
```
- [ ] **Step 2:** `npx vitest run tests/domain` → FAIL (modules missing).
- [ ] **Step 3:** Implement signatures above.
- [ ] **Step 4:** `npx vitest run tests/domain` → PASS. Commit "domain math".

### Task 3: Sheet import

**Files:** Create `data/seed/{meeting,wynn,smor,scc,moto}.csv` (CSV export of each gid: meeting 1176814288, WYNN 1169896691, SMOR 164829788, SCC 1039246572, MOTO 1055086254), `lib/import/parse-sheet.ts`, `prisma/seed.ts`; Test `tests/import/parse-sheet.test.ts`

**Interfaces:**
- Consumes: `parseThb` (Task 2)
- Produces:
  - `parseLedger(csv: string, company: CompanyCode): LedgerRow[]` with `LedgerRow = {poNumber: string; poDate: Date | null; customer: string; description: string; value: number; vat: number; isNew: boolean}` — skips header/title/`Total` rows; `poNumber` trimmed
  - `parseMeeting(csv: string): {orders: OrderRow[]; quotations: QuoteRow[]; progress: ProgressRow[]; issues: IssueRow[]}` — sections located by their heading text (`2.1`, `2.2`, `3.1`, `4.`, `5.`), not row numbers
  - `normalizeCustomer(name: string): string` — G-TEC/G-Tec/G-TEKT → `G-TEKT`; INABA/Inaba/Thai Inaba/Thai inaba → `Thai Inaba`; Eurofin/Eurofins → `Eurofins`; else trimmed
  - `parseSheetDate(s: string): Date | null` — accepts `1/13/2026` (M/D/YYYY), `18-Jun-26`, `26/11/26` (D/M/YY); blank → null
- Seed logic: companies, targets, users (7 initials + one `admin@wynn.local` MANAGEMENT), customers, jobs from ledgers; owner/status note/due date from meeting orders matched by trimmed PO number; quotations; issues; progress % matched by customer+title when no PO.

- [ ] **Step 1: tests** (fixtures are 3–4 line excerpts of the real CSVs inline)
```ts
const rows = parseLedger(wynnExcerpt, 'WYNN')
expect(rows.filter(r => r.poNumber === '4101582015')).toHaveLength(2)
expect(rows.find(r => r.poNumber === 'INK3-IG20261119-00206')).toBeTruthy() // trailing space trimmed
expect(parseLedger(sccExcerpt,'SCC').find(r=>r.poNumber==='INK-FC20260126-00300')?.poDate).toBeNull()
expect(parseLedger(wynnExcerpt,'WYNN').some(r=>r.poNumber==='')).toBe(false) // Total row skipped
expect(normalizeCustomer('G-Tec')).toBe('G-TEKT')
expect(parseSheetDate('18-Jun-26')?.toISOString().slice(0,10)).toBe('2026-06-18')
expect(parseSheetDate('26/11/26')?.toISOString().slice(0,10)).toBe('2026-11-26')
const m = parseMeeting(meetingExcerpt)
expect(m.quotations[0]).toMatchObject({ quoteNumber:'202608001', value:5_400_000, probability:40, owner:'CS' })
```
- [ ] **Step 2:** run → FAIL. **Step 3:** implement (use `csv-parse/sync`; build dates in UTC). **Step 4:** run → PASS.
- [ ] **Step 5:** `npx prisma db seed` → Expected: job totals per company equal sheet totals: WYNN 33,277,240.00 · SMOR 14,362,111.00 · SCC 1,704,560.00 · MOTO 5,571,376.35 (print these from seed). Commit "sheet import".

### Task 4: Auth and scoping

**Files:** Create `lib/auth/password.ts`, `lib/auth/session.ts`, `lib/scope.ts`, `middleware.ts`, `app/(auth)/login/page.tsx`, `app/(auth)/login/actions.ts`; Test `tests/scope.test.ts`

**Interfaces:**
- Produces:
  - `type Viewer = { id: string; role: Role; name: string; initials: string }`
  - `getViewer(): Promise<Viewer>` — redirects to `/login` if no session
  - `resolveSubject(viewer: Viewer, asUserId?: string | null): string | null` — returns `null` (= everyone) for Management without `as`; `asUserId` for Management with `as`; always `viewer.id` for Sale Eng. regardless of `as`
  - `ownerWhere(subject: string | null): { ownerId?: string }` — used for Job, Quotation, Issue, and `{ job: { ownerId } }` for Milestone/BillingInstallment
  - `assertCanAccess(viewer: Viewer, ownerId: string | null): void` — throws `notFound()` when Sale Eng. and ownerId ≠ viewer.id
- Session: HS256 JWT in `session` HTTP-only cookie, 7 days; middleware redirects unauthenticated requests (except `/login`).

- [ ] **Step 1: tests**
```ts
const se = { id:'u1', role:'SALE_ENGINEER' } as Viewer, mg = { id:'m1', role:'MANAGEMENT' } as Viewer
expect(resolveSubject(se, 'u2')).toBe('u1')
expect(resolveSubject(mg, null)).toBeNull()
expect(resolveSubject(mg, 'u2')).toBe('u2')
expect(ownerWhere(null)).toEqual({})
expect(() => assertCanAccess(se, 'u2')).toThrow()
expect(() => assertCanAccess(mg, 'u2')).not.toThrow()
```
- [ ] **Step 2–4:** fail → implement → pass. Login page: email + password; on `mustChangePassword` redirect to `/profile`.
- [ ] **Step 5:** Manual: log in as `admin@wynn.local`, reach `/`; logged-out `/jobs` → `/login`. Commit "auth and scoping".

### Task 5: App shell and themes

**Files:** Create `app/(app)/layout.tsx`, `components/shell/{sidebar,topbar,theme-toggle,notification-bell,user-menu}.tsx`, `components/providers.tsx`; Modify `app/globals.css`, `app/layout.tsx`

**Interfaces:** Consumes `getViewer`. Produces `<PageHeader title actions />`, `<KpiCard title subtitle value badge footer chart />`, `<StatusPill tone="good|warn|bad|neutral" />` in `components/shell/`.

- [ ] **Step 1:** Run ui-ux-pro-max skill for a SaaS sales dashboard palette; set shadcn tokens for `:root` and `.dark` (zinc neutrals, emerald good / amber warn / rose bad, one teal accent).
- [ ] **Step 2:** Sidebar groups: ภาพรวม (Home), งานขาย (Jobs, Quotations, Timeline), การเงิน (Forecast, Cash Flow), ติดตาม (Issues, Meeting Report); Settings shown only for MANAGEMENT; collapsible; user menu bottom. Topbar: breadcrumb, `New Job`, theme toggle (Light/Dark/System, saves to `User.theme` via Server Action), bell with unread count.
- [ ] **Step 3:** Verify in browser at 1280 and 768 widths, both themes: no contrast failures, sidebar collapses to sheet on < 1024. Commit "app shell".

### Task 6: Dashboards

**Files:** Create `app/(app)/page.tsx`, `lib/queries/dashboard.ts`, `components/dashboard/{management-dashboard,engineer-dashboard,view-as-select}.tsx`, `components/charts/{bar-progress,trend-area,donut}.tsx`

**Interfaces:**
- Consumes: `resolveSubject`, `ownerWhere`, Task 2 math.
- Produces: `getDashboard(subject: string | null, year: number, asOf: Date): Promise<DashboardData>` where `DashboardData = { kpis: {sales; target|null; achievementPct|null; openJobs; overdueJobs; marginPct|null; weightedPipeline; cashNext30}; byCompany: {code; name; target; actual; pct; status}[]; monthly: {month; sales}[]; byEngineer: {userId; initials; sales; openJobs; overdue}[]; dueSoon: Job[]; topQuotes: Quotation[] }`.

- [ ] **Step 1:** Management view (subject null): company performance table matching sheet §1 (target, actual, gap, %, status pill), monthly trend, margin by company, forecast vs target, cash next 3 months, engineer leaderboard; each leaderboard row links `/?as=<id>`. `ViewAsSelect` in header for Management only.
- [ ] **Step 2:** Engineer view: own KPIs, due-soon list, my quotations, my cash expected.
- [ ] **Step 3:** Verify: as admin, WYNN row shows 33,277,240 / 30,000,000 = 110.92%; as PT, only PT's jobs counted; PT visiting `/?as=<CS id>` still sees PT. Commit "dashboards".

### Task 7: Jobs (list, detail, edit, margin, milestones, billing)

**Files:** Create `app/(app)/jobs/page.tsx`, `app/(app)/jobs/[id]/page.tsx`, `app/(app)/jobs/new/page.tsx`, `app/(app)/jobs/actions.ts`, `lib/validation/job.ts`, `components/jobs/*`; Test `tests/jobs/actions.test.ts`

**Interfaces:**
- Produces Server Actions: `saveJob(input: JobInput)`, `deleteJob(id)`, `saveMilestone(jobId, input)`, `saveInstallment(jobId, input)`, `assignOwner(jobId, ownerId)` (Management only). All call `assertCanAccess`; Sale Eng. creating a job gets `ownerId = viewer.id` forced.
- `JobInput` zod: value ≥ 0, cost ≥ 0 optional, progress 0–100, dueDate ≥ startDate when both set.

- [ ] **Step 1: tests** (action logic extracted into `lib/jobs/service.ts` taking `viewer` + prisma, tested against the dev DB in a transaction rolled back after each test)
```ts
await expect(updateJob(seViewer, otherUsersJobId, {...})).rejects.toThrow()   // Review Focus 1
expect((await createJob(seViewer, { ...input, ownerId: 'someoneElse' })).ownerId).toBe(seViewer.id)
expect(JobSchema.safeParse({ ...input, progress: 120 }).success).toBe(false)
```
- [ ] **Step 2–4:** fail → implement → pass.
- [ ] **Step 5:** List: filters company/owner(Management)/status/month/search, columns PO, ลูกค้า, รายการ, มูลค่า, margin %, progress bar, due date, status pill, owner; "Unassigned" tab for Management. Detail tabs: Overview (value, VAT, cost, margin, status note), Timeline (milestones + bar), Billing (installments, totals billed/paid/outstanding). Commit "jobs".

### Task 8: Quotations, Timeline, Forecast, Cash Flow

**Files:** Create `app/(app)/{quotations,timeline,forecast,cashflow}/page.tsx`, `app/(app)/quotations/actions.ts`, `components/timeline/gantt.tsx`

**Interfaces:** Consumes `ownerWhere`, `weightedPipeline`, `cashflowByMonth`. Produces `markQuoteWon(id): Promise<{jobId}>` (creates Job copying company/customer/owner/value, sets quote `status=WON`, `jobId`).

- [ ] **Step 1:** Quotations table + summary like sheet §3.2 (count & value per engineer × company); create/edit; Won/Lost.
- [ ] **Step 2:** Timeline: Gantt rows = jobs with start/due, today line, overdue bars rose, grouped by owner.
- [ ] **Step 3:** Forecast: 12-month chart actual sales + weighted pipeline + scheduled billing vs monthly target (annual/12).
- [ ] **Step 4:** Cash Flow: expected vs received bars by month; overdue receivables table.
- [ ] **Step 5:** Verify as Management and as one engineer; numbers scope correctly. Commit "pipeline pages".

### Task 9: Issues and Meeting Report

**Files:** Create `app/(app)/issues/page.tsx`, `app/(app)/issues/actions.ts`, `app/(app)/report/page.tsx`

- [ ] **Step 1:** Issues CRUD (company or ALL, customer, topic, problem, solution, owner, due, status text, resolved).
- [ ] **Step 2:** Report `?month=YYYY-MM`: sheet sections 1–5 rebuilt from data (§2.1 orders before month not PAID, §2.2 orders with poDate in month, §3.1 open quotes, §3.2 summary, §4 in-progress jobs, §5 open issues); print stylesheet (A4 landscape, light theme forced). Verify against sheet for 2026-11: §2.2 total 5,770,367.85. Commit "issues and report".

### Task 10: Notifications

**Files:** Create `lib/domain/notify-rules.ts`, `lib/notifications.ts`, `app/(app)/notifications/page.tsx`, `app/api/cron/notifications/route.ts`; Test `tests/domain/notify-rules.test.ts`

**Interfaces:**
- Produces `evaluateRules(input: {today: Date; jobs; installments; quotes; issues; companies}): Draft[]` with `Draft = {type; ownerId: string | null; alsoManagement: boolean; entityId; title; message; link}`; `generateNotifications(today: Date): Promise<number>` expands drafts to recipients and upserts on the unique key; called from `(app)/layout.tsx` at most once per hour (timestamp in a `Setting` row or in-memory) and from the cron route (protected by `CRON_SECRET` header).

- [ ] **Step 1: tests** — one per rule from spec table, with `today = 2026-12-17`:
```ts
expect(types(evaluateRules({ today, jobs:[job({dueDate:'2026-12-15',status:'IN_PROGRESS'})] }))).toContain('JOB_OVERDUE')
expect(types(evaluateRules({ today, jobs:[job({dueDate:'2026-12-15',status:'PAID'})] }))).not.toContain('JOB_OVERDUE')
expect(types(evaluateRules({ today, jobs:[job({dueDate:'2026-12-24'})] }))).toContain('JOB_DUE_SOON')   // 7 days inclusive
expect(types(evaluateRules({ today, jobs:[job({dueDate:'2026-12-25'})] }))).not.toContain('JOB_DUE_SOON')
// BILLING_DUE_SOON, PAYMENT_OVERDUE, QUOTE_PAST_CLOSE, ISSUE_DUE (3 days), BELOW_TARGET (<50% prorated, ownerId null, alsoManagement true)
```
- [ ] **Step 2–4:** fail → implement → pass; run generator twice → second run inserts 0.
- [ ] **Step 5:** Bell dropdown shows latest 8, unread count, mark all read; page lists all with filter by type. Commit "notifications".

### Task 11: Settings and profile

**Files:** Create `app/(app)/settings/{users,targets,companies}/page.tsx` + actions, `app/(app)/profile/page.tsx`

- [ ] **Step 1:** Users: create/edit (name, initials, email, role, active), reset password. Targets: company × year grid, optional monthly. All actions reject non-Management (test one in `tests/settings.test.ts`: `await expect(saveTarget(seViewer, …)).rejects.toThrow()`).
- [ ] **Step 2:** Profile: change password (clears `mustChangePassword`), theme. Commit "settings".

### Task 12: End-to-end verification

- [ ] `npx vitest run` → all pass. `npm run build` → success.
- [ ] Start dev server; in browser: log in as admin → dashboard totals match sheet §1; switch theme both ways; view-as PT; log in as PT → only PT jobs in Jobs, Timeline, Cash Flow; open a CS job URL → 404; bell shows overdue items; report 2026-11 matches sheet. Screenshot both themes.
- [ ] Write `README.md`: setup (MySQL, `.env`, `npm i`, `prisma migrate deploy`, `prisma db seed`), default logins, cron URL. Commit "readme and verification".
