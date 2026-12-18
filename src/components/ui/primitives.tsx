import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export type Tone = "neutral" | "accent" | "ok" | "warn" | "danger" | "info";

export function Badge({ children, tone = "neutral", dot = false }: { children: ReactNode; tone?: Tone; dot?: boolean }) {
  return (
    <span className="badge" data-tone={tone}>
      {dot ? <span className="badge-dot" /> : null}
      {children}
    </span>
  );
}

export function EmptyState({
  icon = "sparkles",
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={18} />
      </div>
      <div style={{ fontWeight: 600, color: "var(--ink)" }}>{title}</div>
      {description ? <div style={{ fontSize: 12.5, maxWidth: 300 }}>{description}</div> : null}
      {action ? <div style={{ marginTop: 10 }}>{action}</div> : null}
    </div>
  );
}

export function Spinner({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-label="Loading" className="spin">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function TypingDots({ label }: { label?: string }) {
  return (
    <span className="typing" role="status" aria-live="polite">
      <span className="typing-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {label ? <span>{label}</span> : null}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
      <div>
        {eyebrow ? <div className="eyebrow mb-1.5">{eyebrow}</div> : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="page-sub max-w-2xl">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Notice({ tone = "warn", children }: { tone?: Tone; children: ReactNode }) {
  const palette: Record<string, { bg: string; border: string; color: string }> = {
    warn: { bg: "var(--warn-soft)", border: "var(--warn-line)", color: "var(--warn)" },
    info: { bg: "var(--info-soft)", border: "var(--info-line)", color: "var(--info)" },
    danger: { bg: "var(--danger-soft)", border: "var(--danger-line)", color: "var(--danger)" },
    ok: { bg: "var(--ok-soft)", border: "var(--ok-line)", color: "var(--ok)" },
    accent: { bg: "var(--accent-soft)", border: "var(--accent-line)", color: "var(--accent-ink)" },
    neutral: { bg: "var(--surface-2)", border: "var(--line)", color: "var(--ink-2)" },
  };
  const theme = palette[tone] ?? palette.neutral;
  return (
    <div
      className="flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-[12.5px]"
      style={{ background: theme.bg, borderColor: theme.border, color: theme.color }}
    >
      <Icon name={tone === "danger" || tone === "warn" ? "alert" : "sparkles"} size={14} style={{ marginTop: 1, flex: "0 0 auto" }} />
      <div>{children}</div>
    </div>
  );
}

export function SkeletonRows({ rows = 4, height = 44 }: { rows?: number; height?: number }) {
  return (
    <div className="p-4 space-y-2">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton" style={{ height }} />
      ))}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
  foot,
  trend,
}: {
  label: string;
  value: string;
  icon: IconName;
  foot: string;
  trend?: Tone;
}) {
  return (
    <div className="card stat-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="kpi-label">{label}</div>
        <div className="kpi-icon" style={trend === "accent" ? { background: "var(--accent-soft)", borderColor: "var(--accent-line)", color: "var(--accent-ink)" } : undefined}>
          <Icon name={icon} size={15} />
        </div>
      </div>
      <div className="kpi-value mt-2.5">{value}</div>
      <div className="kpi-foot mt-1.5">{foot}</div>
    </div>
  );
}

const SENTIMENT_TONE: Record<string, Tone> = {
  Positive: "ok",
  Neutral: "neutral",
  "At Risk": "warn",
  Negative: "danger",
};

const STAGE_TONE: Record<string, Tone> = {
  New: "neutral",
  Qualified: "info",
  Discovery: "info",
  Proposal: "accent",
  Negotiation: "warn",
  "Closed Won": "ok",
  "Closed Lost": "danger",
};

const PRIORITY_TONE: Record<string, Tone> = {
  P0: "danger",
  P1: "warn",
  P2: "info",
  P3: "neutral",
  High: "danger",
  Medium: "warn",
  Low: "neutral",
};

export function sentimentTone(sentiment: string): Tone {
  return SENTIMENT_TONE[sentiment] ?? "neutral";
}

export function stageTone(stage: string): Tone {
  return STAGE_TONE[stage] ?? "neutral";
}

export function priorityTone(priority: string): Tone {
  return PRIORITY_TONE[priority] ?? "neutral";
}

export function renderEmail(text: string): { __html: string } {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  return { __html: escaped };
}
