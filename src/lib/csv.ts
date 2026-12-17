import type { Lead } from "./types";

export const CRM_COLUMNS = [
  "Lead ID",
  "Name",
  "Email",
  "Company",
  "Role",
  "Priority",
  "Deal Stage",
  "Sentiment",
  "Next Action",
  "Owner",
  "Estimated Value",
  "Source",
  "Follow-ups",
  "Last Contact",
  "Created",
  "Notes",
] as const;

function escapeCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function leadsToRows(leads: Lead[]): (string | number)[][] {
  return leads.map((lead) => [
    lead.id,
    lead.name,
    lead.email,
    lead.company,
    lead.role,
    lead.priority,
    lead.dealStage,
    lead.sentiment,
    lead.nextAction,
    lead.owner,
    lead.estimatedValue,
    lead.source,
    lead.followUps.length,
    lead.lastContactAt ?? "",
    lead.createdAt,
    lead.inquiry,
  ]);
}

export function leadsToCsv(leads: Lead[]): string {
  const header = CRM_COLUMNS.map(escapeCell).join(",");
  const body = leadsToRows(leads)
    .map((row) => row.map(escapeCell).join(","))
    .join("\n");
  return `${header}\n${body}\n`;
}

export function leadsToSheetObjects(leads: Lead[]): Record<string, string | number>[] {
  return leadsToRows(leads).map((row) => {
    const record: Record<string, string | number> = {};
    CRM_COLUMNS.forEach((column, index) => {
      record[column] = row[index] ?? "";
    });
    return record;
  });
}
