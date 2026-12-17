import { leadsToCsv } from "@/lib/csv";
import { logActivity, updateStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const csv = await updateStore((store) => {
    logActivity(store, {
      kind: "export",
      actor: "You",
      title: "CRM exported to CSV",
      detail: `${store.leads.length} lead rows, ${store.leads.reduce((total, lead) => total + lead.followUps.length, 0)} follow-ups included.`,
      entityType: "workspace",
      entityId: null,
      entityLabel: "CRM export",
      minutesSaved: 0,
      mode: null,
    });
    return leadsToCsv(store.leads);
  });

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="flowpilot-crm-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
