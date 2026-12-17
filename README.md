# FlowPilot AI — Workflow & Lead Automation

An AI operations layer for busy enterprise partnership and support teams (think Google / YouTube partner
teams). Inbound leads, support messages and call transcripts are enriched, routed and written back to the
CRM automatically — with a full audit trail of everything the AI did.

Built with **Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS v4**, a **JSON-file store**
(no database server needed) and **Gemini** through `@google/genai` for all reasoning.

> Runs out of the box with **no API key**: a deterministic mock AI engine and realistic seeded data
> (YouTube creator partnerships, Google Cloud support tickets, enterprise sales calls) drive every
> feature. Add a key to switch to Gemini at any time.

---

## Features

### 1. Automated lead follow-up engine
- Intake form + `POST /api/leads` endpoint (name, email, company, role, inquiry, priority, value, source).
- On ingest, one AI call returns: a personalised email draft, a 3-step sequence (day 0 / 3 / 7) and the
  extracted CRM fields. The row is created already enriched and sequenced.
- Per-lead **Draft next follow-up** re-runs the AI against the latest notes; each draft keeps its
  rationale and can be marked Drafted / Scheduled / Sent.

### 2. Automated spreadsheet / CRM updater
- Interactive CRM table with **inline** deal stage and owner editing, plus a detail drawer for sentiment,
  priority, next action, value and notes. Every edit is persisted and audited.
- AI extracts **Deal Stage, Sentiment, Next Action, Owner** from the notes and writes them to the row.
- **Export CSV** (`GET /api/leads/export`) and **Sync to Google Sheets**
  (`POST /api/leads/sync-sheets`). With `GOOGLE_SHEETS_WEBHOOK_URL` set, rows are POSTed to a Sheets web
  app; without it, the dialog explains the 3-step Apps Script setup and offers the CSV.

### 3. Support message triage & routing
- Inbox simulator with a **Simulate incoming** button feeding realistic creator/cloud messages.
- AI classifies **Category** (Billing, Technical Issue, Partnership, Urgent Escalation, General),
  **Sentiment**, **Priority (P0–P3)**, assigns the **team queue**, an SLA and a suggested reply.
- One-click **Triage all**, copy/approve replies, and resolve.

### 4. Call & meeting summariser
- Paste a transcript or drop/upload a `.txt` file.
- Structured output: **executive overview, key takeaways, action items with owner + deadline, decisions,
  risks, next step, sentiment**.
- Optionally link a CRM record: the meeting updates that lead's stage, sentiment, next action and owner.

### 5. Unified dashboard & audit log
- KPIs: Leads Followed Up, Tickets Triaged, Hours Saved, CRM Updates, pipeline, automation rate,
  7-day automation volume.
- Real-time activity feed plus a filterable, searchable **audit log** recording actor, mode (live/mock),
  affected record and minutes saved for every action.

### Demo Mode / Mock AI toggle
The topbar switch flips between **Live AI (Gemini)** and **Demo AI (mock engine)** at runtime — no restart
needed. With no `GEMINI_API_KEY`, the app is always in Demo Mode and everything still works end to end.
If a live Gemini call fails, the request falls back to the mock output and surfaces a notice instead of
breaking the workflow.

---

## Quick start

Requirements: **Node.js 18.18+** (tested on Node 24) and npm.

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure environment
cp .env.example .env.local
# add GEMINI_API_KEY to .env.local if you have one

# 3. Run the dev server
npm run dev
```

Open <http://localhost:3000>. Demo data is seeded automatically on first request into `data/store.json`.

### Enabling Gemini

1. Create a key at <https://aistudio.google.com/app/apikey>.
2. Put it in `.env.local`:
   ```bash
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite   # optional override
   ```
3. Restart `npm run dev`. The topbar pill switches to **Live AI**; the Demo toggle still lets you drop back
   to the mock engine for a deterministic demo.

### Google Sheets sync (optional)

`Sync to Sheets` posts `{ sheetName, syncedAt, rows: [...] }` to a Google Apps Script web app.

1. Create a Sheet → **Extensions → Apps Script**.
2. Paste the script shown in the sync dialog (also below), then
   **Deploy → New deployment → Web app**, access "anyone with the link".
3. Add the deployment URL:
   ```bash
   GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
   ```
4. Restart the server. The dialog will report how many rows were appended.

```javascript
function doPost(e) {
  const payload = JSON.parse(e.postData.contents);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("FlowPilot CRM")
    || SpreadsheetApp.getActiveSpreadsheet().insertSheet("FlowPilot CRM");
  const rows = payload.rows;
  if (!rows.length) return ContentService.createTextOutput("no rows");

  const headers = Object.keys(rows[0]);
  if (sheet.getLastRow() === 0) sheet.appendRow(headers);
  const values = rows.map(row => headers.map(h => row[h]));
  sheet.getRange(sheet.getLastRow() + 1, 1, values.length, headers.length).setValues(values);

  return ContentService.createTextOutput(JSON.stringify({ ok: true, appended: values.length }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Enables live Gemini calls. Absent → Demo Mode. |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.5-flash-lite`. |
| `DEMO_MODE` | No | `true` forces the mock engine even with a key. |
| `GOOGLE_SHEETS_WEBHOOK_URL` | No | Apps Script URL for Sheets sync; falls back to CSV. |
| `DATA_DIR` | No | Store location, defaults to `./data`. |

The runtime Demo toggle (topbar) is persisted in the store and takes precedence over `DEMO_MODE`.

---

## Scripts

```bash
npm run dev        # dev server on 0.0.0.0:3000
npm run build      # production build + type check
npm run start      # serve the production build
npm run typecheck  # tsc --noEmit
npm run reset      # delete data/store.json (re-seeds on next request)
```

---

## API reference

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/status` | AI mode, model, key presence, record counts |
| `POST` | `/api/status` | `{ demoMode: true \| false \| null }` — runtime mode switch |
| `GET` | `/api/leads` | All CRM leads |
| `POST` | `/api/leads` | Ingest a lead → AI draft + sequence + CRM extraction |
| `PATCH` | `/api/leads/:id` | Inline CRM fields; `{ followUpId, followUpStatus }` to advance a step |
| `POST` | `/api/leads/:id/followup` | Draft the next follow-up and re-score the CRM row |
| `GET` | `/api/leads/export` | CSV download of the CRM |
| `POST` | `/api/leads/sync-sheets` | Push rows to the Sheets webhook (or return CSV) |
| `GET` | `/api/tickets` | Inbox messages + queue summary |
| `POST` | `/api/tickets` | Ingest an inbound message (untriaged) |
| `POST` | `/api/tickets/:id/triage` | Classify, route, set SLA, draft reply |
| `PATCH` | `/api/tickets/:id` | Update ticket status |
| `GET` | `/api/meetings` | Summary history |
| `POST` | `/api/meetings` | Summarise a transcript and update the linked lead |
| `GET` | `/api/activity` | Audit log (`?limit=&kind=&q=`) |
| `GET` | `/api/metrics` | Dashboard metrics + recent activity |
| `POST` | `/api/demo/reset` | Restore the seeded demo workspace |

All AI endpoints return `{ ..., ai: { mode, model, latencyMs, notice } }` so the UI can show whether a
result came from Gemini or the mock engine, and why.

---

## Project structure

```
src/
├── app/
│   ├── layout.tsx            # app shell: sidebar, topbar, toasts
│   ├── page.tsx              # dashboard
│   ├── leads/page.tsx        # leads & CRM
│   ├── inbox/page.tsx        # support inbox
│   ├── meetings/page.tsx     # call summariser
│   ├── activity/page.tsx     # audit log
│   ├── globals.css           # design tokens + component styles
│   └── api/                  # route handlers (see table above)
├── components/
│   ├── shell/                # sidebar, topbar, nav metadata
│   ├── ui/                   # primitives, drawer, modal, toasts, icons
│   ├── dashboard/            # KPI + activity dashboard
│   ├── leads/                # CRM table, lead drawer, intake form, Sheets dialog
│   ├── inbox/                # two-pane triage workspace
│   ├── meetings/             # transcript composer + summary renderer
│   └── activity/             # audit log view
└── lib/
    ├── ai/engine.ts          # Gemini client, schemas, normalisers, mock fallback
    ├── ai/prompts.ts         # system prompts + structured-output schemas
    ├── ai/mock.ts            # deterministic mock AI (classification, drafting, extraction)
    ├── store.ts              # JSON persistence with a serialised write queue
    ├── seed.ts               # realistic demo workspace
    ├── metrics.ts            # dashboard aggregates
    ├── csv.ts                # CRM CSV serialiser
    └── types.ts              # shared domain model
```

### Storage

A single JSON document at `data/store.json` (git-ignored) holds `leads`, `tickets`, `meetings`, `activity`
and `settings`. Writes go through a serialised queue with a global cache so concurrent requests cannot
clobber each other. Delete the file or use **Reset demo** in the topbar to restore the seed.

### AI contract

Every AI task uses a strict JSON schema (`responseSchema` in `lib/ai/prompts.ts`) and is normalised before
it touches the store — enum values are clamped, missing strings fall back to the mock output, and arrays
are bounded. The mock engine returns the exact same shapes, so no UI code branches on which engine ran.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Pill says "Demo AI" with a key set | Restart after editing `.env.local`; confirm `GEMINI_API_KEY` is non-empty. |
| `Gemini call failed …` notice | The live call failed (quota, network, model access); the app fell back to mock output and logged it. |
| Sheets sync says "not configured" | Set `GOOGLE_SHEETS_WEBHOOK_URL`, redeploy the Apps Script as a web app, restart. |
| Want a clean workspace | Topbar → **Reset demo**, or `npm run reset`. |
| Port 3000 busy | `npm run dev -- -p 3001`. |
