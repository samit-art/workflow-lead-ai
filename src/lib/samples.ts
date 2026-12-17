export type SampleMessage = {
  fromName: string;
  fromEmail: string;
  org: string;
  subject: string;
  body: string;
};

export const SAMPLE_MESSAGES: SampleMessage[] = [
  {
    fromName: "Iris Chen",
    fromEmail: "iris.chen@meridian.tv",
    org: "Meridian TV",
    subject: "Invoice INV-2291 billed the wrong currency",
    body: "Our November invoice came through in EUR even though the contract is denominated in USD. Finance flagged a 6% FX variance and we need a corrected invoice before our month-end close on the 5th. Can you confirm the contract currency on your side and reissue?",
  },
  {
    fromName: "Tomas Ruiz",
    fromEmail: "tomas.ruiz@vantage-stream.io",
    org: "Vantage Stream",
    subject: "Live dashboard is down for the whole team",
    body: "Nobody on our team can load the analytics dashboard since about 08:40 CET — we get a blank screen and a 502 in the network tab. We have a sponsor review in two hours and need the numbers. This is urgent for us.",
  },
  {
    fromName: "Priya Desai",
    fromEmail: "priya@northstar-creators.com",
    org: "Northstar Creators",
    subject: "Interested in a co-selling partnership for 40 channels",
    body: "We manage 40 creator channels with 3.4M combined subscribers and we would love to explore a co-selling partnership around the YouTube Partner Program. We are also interested in a revenue-share workshop for our top creators. Who should we speak with?",
  },
  {
    fromName: "Owen Baptiste",
    fromEmail: "owen@latticeworks.dev",
    org: "Latticeworks",
    subject: "API returning 403 after key rotation",
    body: "We rotated our service account key this morning and every call now returns PERMISSION_DENIED 403. We followed the docs exactly. Our nightly data pipeline has failed twice and we would appreciate a quick pointer or a workaround we can apply today.",
  },
  {
    fromName: "Márcia Alves",
    fromEmail: "marcia@estudiokite.br",
    org: "Estudio Kite",
    subject: "Question about age-restricted content policy",
    body: "One of our channels received an age restriction and we are not sure which policy triggered it. Is there documentation that explains the appeals process and typical review time? We are not disputing it, just trying to understand what to fix.",
  },
];

export const SAMPLE_TRANSCRIPT = `Priya Desai (Creator Network Lead, Northstar Creators): Thanks for jumping on. We want to move from ad-hoc collabs to a formal co-selling partnership.
Dana Whitfield (Partnerships, Google): That makes sense at your scale. What does success look like for the first two quarters?
Priya Desai: We want to double the number of channels in the Partner Program from 40 to 80 and get a revenue-share workshop for our top 20 creators.
Dana Whitfield: Doubling in two quarters is aggressive but achievable if we prioritise channels with 100K+ subscribers first.
Priya Desai: Agreed. Decision: we focus on the 100K+ tier for the first cohort and revisit the long tail in Q3.
Dana Whitfield: I'll send the co-selling framework and the eligibility checklist by Wednesday.
Priya Desai: And I'll pull the channel metrics for the 100K+ tier and share them by Friday.
Dana Whitfield: One risk: our workshop capacity is two sessions per month, so we should book the first one now.
Priya Desai: Let's book the first workshop for the second week of next month.
Dana Whitfield: I'll confirm the date with the workshop team by Monday and send a calendar hold.
Priya Desai: Perfect. Our CFO will also want a revenue projection before we sign anything.
Dana Whitfield: Understood. I'll include a projection model with the framework.
Priya Desai: Great — let's keep the weekly sync on Tuesdays.`;

export const SAMPLE_LEAD = {
  name: "Priya Desai",
  email: "priya@northstar-creators.com",
  company: "Northstar Creators",
  role: "Creator Network Lead",
  priority: "High" as const,
  estimatedValue: 220000,
  source: "Inbound · Creator form",
  inquiry:
    "Manages 40 creator channels with 3.4M combined subscribers. Wants to double Partner Program participation to 80 channels in two quarters and run a revenue-share workshop for the top 20 creators. CFO needs a revenue projection before signature.",
};
