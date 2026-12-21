import { leadsToCsv, leadsToSheetObjects } from "@/lib/csv";
import { fail, ok, readBody } from "@/lib/api";
import { logActivity } from "@/lib/store";
import { resolveTeam } from "@/lib/teams";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WEBHOOK = () => process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim() || "";

export async function GET(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { store } = resolved.ctx;
  return ok({
    configured: Boolean(WEBHOOK()),
    rowCount: store.leads.length,
    csv: leadsToCsv(store.leads),
  });
}

export async function POST(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { ctx } = resolved;
  await readBody<Record<string, unknown>>(request);
  const store = ctx.store;
  const webhook = WEBHOOK();
  const rows = leadsToSheetObjects(store.leads);

  if (!webhook) {
    return ok(
      {
        configured: false,
        pushed: false,
        rowCount: rows.length,
        csv: leadsToCsv(store.leads),
        message:
          "No GOOGLE_SHEETS_WEBHOOK_URL configured. Download the CSV below, or point the variable at a Google Apps Script Web App to append rows directly.",
      },
      200,
    );
  }

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sheetName: "FlowPilot CRM",
        syncedAt: new Date().toISOString(),
        rows,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      return fail(`Sheets webhook responded ${response.status}. Nothing was written.`, 502);
    }

    const values = await ctx.update(async (current) => {
      logActivity(current, {
        kind: "sheets_sync",
        actor: "System",
        title: "CRM rows synced to Google Sheets",
        detail: `${rows.length} lead rows pushed to the master tracker worksheet.`,
        entityType: "workspace",
        entityId: null,
        entityLabel: "Master CRM tracker",
        minutesSaved: 9,
        mode: null,
      });
      return current.leads.length;
    });

    return ok({ configured: true, pushed: true, rowCount: values, message: `Pushed ${rows.length} rows to Google Sheets.` });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown network error";
    return fail(`Could not reach the Sheets webhook: ${message}`, 502);
  }
}
