"use client";

import { useEffect, useState } from "react";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icons";
import { Notice, Spinner, TypingDots } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiSend } from "@/lib/client";
import { SAMPLE_LEAD } from "@/lib/samples";
import { LEAD_PRIORITIES } from "@/lib/types";
import type { AiMode, Lead, LeadPriority } from "@/lib/types";

type AiInfo = { mode: AiMode; model: string; latencyMs: number; notice: string | null };

const EMPTY = {
  name: "",
  email: "",
  company: "",
  role: "",
  inquiry: "",
  priority: "Medium" as LeadPriority,
  estimatedValue: "",
  source: "Inbound · Manual entry",
};

export function NewLeadDrawer({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (lead: Lead, ai: AiInfo) => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(EMPTY);
      setError(null);
    }
  }, [open]);

  function set<K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await apiSend<{ lead: Lead; ai: AiInfo }>("/api/leads", "POST", {
        ...form,
        estimatedValue: Number(form.estimatedValue) || 0,
      });
      toast.push("Lead processed", {
        message:
          result.ai.mode === "live"
            ? `Gemini enriched the CRM row and drafted ${result.lead.followUps.length} follow-ups in ${(result.ai.latencyMs / 1000).toFixed(1)}s.`
            : `Mock engine enriched the CRM row and drafted ${result.lead.followUps.length} follow-ups.`,
        tone: "ok",
      });
      onCreated(result.lead, result.ai);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the lead");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="New lead"
      subtitle="The AI reads the notes, fills the CRM fields and drafts the follow-up sequence"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="new-lead-form" className="btn btn-primary" disabled={busy}>
            {busy ? <Spinner size={13} /> : <Icon name="sparkles" size={14} />}
            {busy ? "Processing…" : "Ingest & enrich lead"}
          </button>
        </>
      }
    >
      {busy ? (
        <div className="mb-3 rounded-[10px] border px-3 py-2.5" style={{ borderColor: "var(--accent-line)", background: "var(--accent-soft)" }}>
          <TypingDots label="Gemini is reading the notes and filling CRM fields…" />
        </div>
      ) : null}
      <form id="new-lead-form" onSubmit={submit} className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="eyebrow">Contact</span>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setForm({ ...SAMPLE_LEAD, estimatedValue: String(SAMPLE_LEAD.estimatedValue) })}
          >
            <Icon name="copy" size={12} />
            Load example
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="lead-name">Full name</label>
            <input
              id="lead-name"
              className="input"
              value={form.name}
              onChange={(event) => set("name", event.target.value)}
              placeholder="Amara Okafor"
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="lead-email">Work email</label>
            <input
              id="lead-email"
              className="input"
              type="email"
              value={form.email}
              onChange={(event) => set("email", event.target.value)}
              placeholder="amara@company.com"
            />
          </div>
          <div>
            <label className="label" htmlFor="lead-company">Company</label>
            <input
              id="lead-company"
              className="input"
              value={form.company}
              onChange={(event) => set("company", event.target.value)}
              placeholder="Northwind Retail"
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="lead-role">Role</label>
            <input
              id="lead-role"
              className="input"
              value={form.role}
              onChange={(event) => set("role", event.target.value)}
              placeholder="VP Growth"
            />
          </div>
          <div>
            <label className="label" htmlFor="lead-priority">Priority</label>
            <select
              id="lead-priority"
              className="select"
              value={form.priority}
              onChange={(event) => set("priority", event.target.value as LeadPriority)}
            >
              {LEAD_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>{priority}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="lead-value">Estimated annual value (USD)</label>
            <input
              id="lead-value"
              className="input"
              inputMode="numeric"
              value={form.estimatedValue}
              onChange={(event) => set("estimatedValue", event.target.value.replace(/[^0-9]/g, ""))}
              placeholder="480000"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="lead-source">Source</label>
          <input
            id="lead-source"
            className="input"
            value={form.source}
            onChange={(event) => set("source", event.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="lead-inquiry">Inquiry / notes</label>
          <textarea
            id="lead-inquiry"
            className="textarea"
            rows={6}
            value={form.inquiry}
            onChange={(event) => set("inquiry", event.target.value)}
            placeholder="Paste the inbound email or your call notes. The more context, the better the draft and the CRM extraction."
            required
          />
          <div className="hint">
            The AI extracts deal stage, sentiment, next action and owner from these notes, then schedules the sequence.
          </div>
        </div>

        {error ? <Notice tone="danger">{error}</Notice> : null}

        <Notice tone="info">
          On submit the app calls the AI once: it drafts the first email, queues a 3-step sequence and writes the extracted
          fields straight into the CRM row. Everything is recorded in the audit log.
        </Notice>
      </form>
    </Drawer>
  );
}
