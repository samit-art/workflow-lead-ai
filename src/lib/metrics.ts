import { DEAL_STAGES, TICKET_PRIORITIES } from "./types";
import type { Store } from "./types";

export type DashboardMetrics = {
  leadsFollowedUp: number;
  followUpsScheduled: number;
  ticketsTriaged: number;
  awaitingTriage: number;
  crmUpdates: number;
  hoursSaved: number;
  minutesSaved: number;
  openPipeline: number;
  wonPipeline: number;
  atRiskLeads: number;
  openP0: number;
  meetingsSummarised: number;
  automationRate: number;
  pipelineByStage: { stage: string; count: number; value: number }[];
  volumeByDay: { day: string; label: string; count: number; minutes: number }[];
  priorityMix: { priority: string; count: number }[];
};

export function computeMetrics(store: Store): DashboardMetrics {
  const leads = store.leads;
  const tickets = store.tickets;

  const leadsFollowedUp = leads.filter((lead) => lead.followUps.length > 0).length;
  const followUpsScheduled = leads.reduce(
    (total, lead) => total + lead.followUps.filter((f) => f.status === "Scheduled").length,
    0,
  );
  const ticketsTriaged = tickets.filter((ticket) => ticket.triagedAt !== null).length;
  const awaitingTriage = tickets.filter((ticket) => ticket.status === "New").length;
  // AI events carry a mode (live/mock). In a team workspace the actor is the teammate's
  // display name, so mode is what marks the action as AI work.
  const isAiEvent = (event: Store["activity"][number]) => event.actor === "AI" || event.mode !== null;
  const crmUpdates = store.activity.filter((event) => event.kind === "crm_update" && isAiEvent(event)).length;
  const minutesSaved = store.activity.reduce((total, event) => total + (event.minutesSaved || 0), 0);
  const hoursSaved = Math.round((minutesSaved / 60) * 10) / 10;

  const openPipeline = leads
    .filter((lead) => lead.dealStage !== "Closed Won" && lead.dealStage !== "Closed Lost")
    .reduce((total, lead) => total + lead.estimatedValue, 0);
  const wonPipeline = leads
    .filter((lead) => lead.dealStage === "Closed Won")
    .reduce((total, lead) => total + lead.estimatedValue, 0);

  const atRiskLeads = leads.filter((lead) => lead.sentiment === "At Risk" || lead.sentiment === "Negative").length;
  const openP0 = tickets.filter((ticket) => ticket.priority === "P0" && ticket.status !== "Resolved").length;
  const meetingsSummarised = store.meetings.length;

  const totalActions = store.activity.filter((event) => event.kind !== "system").length;
  const aiActions = store.activity.filter(isAiEvent).length;
  const automationRate = totalActions ? Math.round((aiActions / totalActions) * 100) : 0;

  const pipelineByStage = DEAL_STAGES.map((stage) => {
    const matching = leads.filter((lead) => lead.dealStage === stage);
    return {
      stage,
      count: matching.length,
      value: matching.reduce((total, lead) => total + lead.estimatedValue, 0),
    };
  });

  const volumeByDay = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    const matching = store.activity.filter((event) => {
      const ts = new Date(event.ts).getTime();
      return ts >= date.getTime() && ts < next.getTime();
    });
    return {
      day: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString("en-US", { weekday: "short" }),
      count: matching.length,
      minutes: matching.reduce((total, event) => total + (event.minutesSaved || 0), 0),
    };
  });

  const priorityMix = TICKET_PRIORITIES.map((priority) => ({
    priority,
    count: tickets.filter((ticket) => ticket.priority === priority).length,
  }));

  return {
    leadsFollowedUp,
    followUpsScheduled,
    ticketsTriaged,
    awaitingTriage,
    crmUpdates,
    hoursSaved,
    minutesSaved,
    openPipeline,
    wonPipeline,
    atRiskLeads,
    openP0,
    meetingsSummarised,
    automationRate,
    pipelineByStage,
    volumeByDay,
    priorityMix,
  };
}
