"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { PageHeader, Spinner } from "@/components/ui/primitives";
import { apiSend } from "@/lib/client";

type AiInfo = {
  mode: "live" | "mock";
  model: string;
  latencyMs: number;
  notice: string | null;
};

type Status = {
  mode: "live" | "mock";
  keyConfigured: boolean;
  model: string;
  workspace: "demo" | "empty" | null;
  counts: { leads: number; tickets: number; meetings: number };
};

type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
  ai?: AiInfo;
  error?: boolean;
};

const SUGGESTIONS = [
  "Which accounts are at risk right now?",
  "Summarise the open support tickets by priority.",
  "What are my next actions today?",
  "List the action items from the latest call.",
];

function renderInline(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={`${keyPrefix}-${index}`}>{part.slice(2, -2)}</strong>;
    }
    return <span key={`${keyPrefix}-${index}`}>{part}</span>;
  });
}

function MessageBody({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="chat-text">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={index} className="chat-gap" />;
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={index} className="chat-bullet">
              <span className="chat-bullet-dot" />
              <span>{renderInline(trimmed.slice(2), `b${index}`)}</span>
            </div>
          );
        }
        return (
          <p key={index} className="chat-para">
            {renderInline(line, `p${index}`)}
          </p>
        );
      })}
    </div>
  );
}

export function CopilotView() {
  const [status, setStatus] = useState<Status | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const counter = useRef(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/status", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`status ${response.status}`);
        return (await response.json()) as Status;
      })
      .then((data) => {
        if (active) setStatus(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, sending]);

  const live = (status?.mode ?? "mock") === "live";
  const emptyWorkspace = status !== null && status.counts.leads + status.counts.tickets + status.counts.meetings === 0;

  async function ask(question: string) {
    const clean = question.trim();
    if (!clean || sending) return;
    setError(null);
    counter.current += 1;
    const userMessage: Message = { id: counter.current, role: "user", content: clean };
    const history = messages
      .filter((message) => !message.error)
      .slice(-6)
      .map((message) => ({ role: message.role, content: message.content }));
    setMessages((current) => [...current, userMessage]);
    setInput("");
    setSending(true);
    try {
      const data = await apiSend<{ reply: string; ai: AiInfo }>("/api/copilot", "POST", { question: clean, history });
      counter.current += 1;
      setMessages((current) => [
        ...current,
        { id: counter.current, role: "assistant", content: data.reply, ai: data.ai },
      ]);
    } catch (caught) {
      counter.current += 1;
      const text = caught instanceof Error ? caught.message : "Unknown error";
      setError(text);
      setMessages((current) => [
        ...current,
        {
          id: counter.current,
          role: "assistant",
          content: `I could not answer that question. ${text}`,
          error: true,
        },
      ]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void ask(input);
    }
  }

  return (
    <div className="copilot">
      <PageHeader
        eyebrow="Gemini live"
        title="AI Copilot"
        description="Ask natural-language questions about your leads, support tickets and call summaries. Answers come from the records in this workspace."
        actions={
          <div
            className="flex items-center gap-2 h-9 px-3 rounded-[9px] border"
            style={{ borderColor: "var(--line)", background: "var(--surface)" }}
            title={status?.keyConfigured ? "Gemini key is configured" : "No GEMINI_API_KEY — mock engine is active"}
          >
            <span
              className="flex items-center gap-1.5 text-[12px] font-semibold"
              style={{ color: live ? "var(--ok)" : "#4338ca" }}
            >
              {status === null ? <Spinner size={13} /> : <Icon name={live ? "zap" : "robot"} size={14} />}
              {status === null ? "Checking…" : live ? "Gemini live" : "Demo AI"}
            </span>
            <span className="text-[11px] mono" style={{ color: "var(--muted)" }}>
              {status === null ? "" : live ? status.model : "mock engine"}
            </span>
          </div>
        }
      />

      {emptyWorkspace ? (
        <div className="copilot-notice">
          Your workspace has no records yet. Add a{" "}
          <Link href="/leads?new=1" className="link">
            lead
          </Link>
          , a{" "}
          <Link href="/inbox" className="link">
            support ticket
          </Link>{" "}
          or a{" "}
          <Link href="/meetings" className="link">
            call transcript
          </Link>
          , or load the{" "}
          <Link href="/" className="link">
            demo workspace
          </Link>
          .
        </div>
      ) : null}

      <section className="card copilot-card">
        <div className="copilot-thread scroll-thin" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="copilot-welcome">
              <span className="copilot-welcome-icon">
                <Icon name="sparkles" size={20} />
              </span>
              <div className="copilot-welcome-title">Ask about your workspace</div>
              <p className="copilot-welcome-text">
                For example: which accounts need attention, how many tickets are waiting, or what came out of the last
                call. The copilot reads only the records in this workspace.
              </p>
              <div className="copilot-suggestions">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="chip copilot-chip"
                    onClick={() => void ask(suggestion)}
                    disabled={sending}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div key={message.id} className="chat-row" data-role={message.role}>
                <span className="chat-avatar">
                  {message.role === "user" ? <Icon name="user" size={14} /> : <Icon name="sparkles" size={14} />}
                </span>
                <div className="chat-bubble" data-role={message.role} data-error={message.error ? "true" : undefined}>
                  <MessageBody content={message.content} />
                  {message.ai ? (
                    <div className="chat-foot">
                      <span className="chat-badge" data-live={message.ai.mode === "live" ? "true" : undefined}>
                        <Icon name={message.ai.mode === "live" ? "zap" : "robot"} size={11} />
                        {message.ai.mode === "live" ? `Gemini live · ${message.ai.model}` : `Demo engine · ${message.ai.model}`}
                      </span>
                      <span>{(message.ai.latencyMs / 1000).toFixed(1)}s</span>
                    </div>
                  ) : null}
                  {message.ai?.notice ? <div className="chat-notice">{message.ai.notice}</div> : null}
                </div>
              </div>
            ))
          )}
          {sending ? (
            <div className="chat-row" data-role="assistant">
              <span className="chat-avatar">
                <Icon name="sparkles" size={14} />
              </span>
              <div className="chat-bubble" data-role="assistant">
                <span className="flex items-center gap-2 text-[12.5px]" style={{ color: "var(--muted)" }}>
                  <Spinner size={13} /> Reading your workspace…
                </span>
              </div>
            </div>
          ) : null}
        </div>

        <form
          className="copilot-composer"
          onSubmit={(event) => {
            event.preventDefault();
            void ask(input);
          }}
        >
          <textarea
            ref={inputRef}
            className="textarea copilot-input"
            rows={2}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ask about leads, tickets, call summaries or next actions…"
            maxLength={2000}
            disabled={sending}
            aria-label="Ask the AI Copilot"
          />
          <div className="copilot-composer-side">
            <span className="hint">Enter to send · Shift+Enter for a new line</span>
            <button type="submit" className="btn btn-primary" disabled={sending || input.trim().length < 2}>
              {sending ? <Spinner size={14} /> : <Icon name="send" size={14} />}
              Send
            </button>
          </div>
        </form>
      </section>

      {error ? (
        <div className="copilot-notice" style={{ color: "var(--danger)" }}>
          {error}
        </div>
      ) : null}

      {messages.length > 0 ? (
        <div className="copilot-tools">
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              setMessages([]);
              setError(null);
              inputRef.current?.focus();
            }}
            disabled={sending}
          >
            <Icon name="refresh" size={13} />
            New chat
          </button>
          <span className="hint">Answers use the current records. They are not saved to the audit log.</span>
        </div>
      ) : null}
    </div>
  );
}
