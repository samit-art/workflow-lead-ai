import type { IconName } from "@/components/ui/icons";

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  countKey?: "leads" | "awaitingTriage" | "activity";
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/leads", label: "Leads & CRM", icon: "leads", countKey: "leads" },
  { href: "/inbox", label: "Support Inbox", icon: "inbox", countKey: "awaitingTriage" },
  { href: "/meetings", label: "Call Summaries", icon: "meeting" },
  { href: "/activity", label: "Audit Log", icon: "activity" },
];

export const COPILOT_HREF = "/copilot";

export const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  "/": { title: "Home", subtitle: "Start a workspace or explore the demo" },
  "/dashboard": { title: "Dashboard", subtitle: "Live automation metrics and audit trail" },
  "/leads": { title: "Leads & CRM", subtitle: "Enriched records, follow-up sequences and Sheets sync" },
  "/inbox": { title: "Support Inbox", subtitle: "AI triage, routing and suggested replies" },
  "/meetings": { title: "Call Summaries", subtitle: "Transcripts to structured executive recaps" },
  "/activity": { title: "Audit Log", subtitle: "Every automated action, with time saved" },
  "/copilot": { title: "AI Copilot", subtitle: "Ask questions about your leads, tickets and calls" },
};
