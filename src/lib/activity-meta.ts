import type { IconName } from "@/components/ui/icons";
import type { ActivityKind } from "./types";

export const KIND_ICON: Record<ActivityKind, IconName> = {
  lead_created: "plus",
  lead_followup: "mail",
  sequence_scheduled: "clock",
  crm_update: "database",
  ticket_triage: "inbox",
  meeting_summary: "meeting",
  sheets_sync: "sheet",
  export: "download",
  system: "activity",
};

export const KIND_LABEL: Record<ActivityKind, string> = {
  lead_created: "Lead captured",
  lead_followup: "Follow-up drafted",
  sequence_scheduled: "Sequence scheduled",
  crm_update: "CRM update",
  ticket_triage: "Ticket triage",
  meeting_summary: "Call summary",
  sheets_sync: "Sheets sync",
  export: "Export",
  system: "System",
};

export type ActivityTone = "accent" | "ok" | "warn" | "neutral" | "info" | "danger";

export const KIND_TONE: Record<ActivityKind, ActivityTone> = {
  lead_created: "info",
  lead_followup: "accent",
  sequence_scheduled: "accent",
  crm_update: "ok",
  ticket_triage: "warn",
  meeting_summary: "info",
  sheets_sync: "neutral",
  export: "neutral",
  system: "neutral",
};
