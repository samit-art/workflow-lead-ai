"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/modal";
import { Badge, Notice, Spinner } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiSend, downloadBlob } from "@/lib/client";

type SyncResult = {
  configured: boolean;
  pushed: boolean;
  rowCount: number;
  csv?: string;
  message: string;
};

const APPS_SCRIPT = `function doPost(e) {
  const payload = JSON.parse(e.postData.contents);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("FlowPilot CRM")
    || SpreadsheetApp.getActiveSpreadsheet().insertSheet("FlowPilot CRM");
  const rows = payload.rows;
  if (!rows.length) return ContentService.createTextOutput("no rows");

  const headers = Object.keys(rows[0]);
  if (sheet.getLastRow() === 0) sheet.appendRow(headers);
  const values = rows.map(row => headers.map(h => row[h]));
  sheet.getRange(sheet.getLastRow() + 1, 1, values.length, headers.length).setValues(values);

  return ContentService.createTextOutput(JSON.stringify({ ok: true, appended: values.length }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export function SheetsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [result, setResult] = useState<SyncResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setError(null);
    setBusy(true);
    apiSend<SyncResult>("/api/leads/sync-sheets", "POST", {})
      .then((payload) => {
        setResult(payload);
        if (payload.pushed) {
          toast.push("Synced to Google Sheets", { message: payload.message, tone: "ok" });
        }
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Sync failed"))
      .finally(() => setBusy(false));
  }, [open, toast]);

  function downloadCsv() {
    if (!result?.csv) return;
    downloadBlob(`flowpilot-crm-${new Date().toISOString().slice(0, 10)}.csv`, result.csv);
    toast.push("CSV downloaded", { message: "Import it into Sheets with File → Import.", tone: "ok" });
  }

  async function copyScript() {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT);
      toast.push("Script copied", { tone: "ok" });
    } catch {
      toast.push("Could not copy", { message: "Select the script manually.", tone: "warn" });
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      width={600}
      title="Sync CRM to Google Sheets"
      subtitle={result?.pushed ? "Rows appended to your sheet" : "One click to your master tracker"}
      footer={
        <>
          <button className="btn" onClick={onClose}>Close</button>
          <button className="btn btn-primary" onClick={downloadCsv} disabled={!result?.csv}>
            <Icon name="download" size={14} />
            Download CSV
          </button>
        </>
      }
    >
      {busy ? (
        <div className="flex items-center gap-2.5 text-[12.5px] py-6 justify-center" style={{ color: "var(--muted)" }}>
          <Spinner size={15} />
          Pushing rows to the Sheets webhook…
        </div>
      ) : error ? (
        <Notice tone="danger">{error}</Notice>
      ) : result?.pushed ? (
        <div className="space-y-3">
          <Notice tone="ok">
            <strong>{result.rowCount} rows pushed.</strong> {result.message}
          </Notice>
          <div className="text-[12px]" style={{ color: "var(--muted)" }}>
            The sheet was updated through <span className="mono">GOOGLE_SHEETS_WEBHOOK_URL</span>. Every sync is written to
            the audit log.
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold">{result?.rowCount ?? 0} CRM rows ready</span>
            <Badge tone="warn">Webhook not configured</Badge>
          </div>

          <Notice tone="info">
            {result?.message ??
              "Set GOOGLE_SHEETS_WEBHOOK_URL to append rows directly to a Sheet. Until then, the CSV export carries every field in this view."}
          </Notice>

          <ol className="text-[12px] space-y-1.5 pl-4" style={{ color: "var(--ink-2)", listStyle: "decimal" }}>
            <li>Create a Google Sheet and open <strong>Extensions → Apps Script</strong>.</li>
            <li>Paste the script below, then <strong>Deploy → New deployment → Web app</strong> (access: anyone with the link).</li>
            <li>
              Add the deployment URL as <span className="mono">GOOGLE_SHEETS_WEBHOOK_URL</span> in{" "}
              <span className="mono">.env.local</span> and restart the dev server.
            </li>
          </ol>

          <div className="relative">
            <button className="btn btn-sm absolute" style={{ top: 8, right: 8 }} onClick={copyScript}>
              <Icon name="copy" size={11} />
              Copy
            </button>
            <pre
              className="mono scroll-thin"
              style={{
                margin: 0,
                padding: "12px 14px",
                maxHeight: 220,
                overflow: "auto",
                borderRadius: 10,
                background: "#0e1729",
                color: "#c9d8ea",
                lineHeight: 1.55,
              }}
            >
              {APPS_SCRIPT}
            </pre>
          </div>

          <div className="text-[11.5px]" style={{ color: "var(--muted)" }}>
            The payload is <span className="mono">{`{ sheetName, syncedAt, rows: [...] }`}</span> with the same columns as the
            CSV export.
          </div>
        </div>
      )}
    </Modal>
  );
}
