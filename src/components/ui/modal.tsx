"use client";

import { useEffect } from "react";
import { Icon } from "./icons";

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 520,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div className="overlay" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{
          position: "fixed",
          zIndex: 51,
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: `min(${width}px, calc(100vw - 32px))`,
          maxHeight: "calc(100vh - 64px)",
          display: "flex",
          flexDirection: "column",
          background: "var(--panel-bg)",
          color: "var(--ink)",
          borderRadius: 14,
          boxShadow: "var(--shadow-lg)",
          border: "1px solid var(--line)",
        }}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b" style={{ borderColor: "var(--line)" }}>
          <div>
            <div className="text-[14px] font-semibold">{title}</div>
            {subtitle ? <div className="text-[12px] mt-0.5" style={{ color: "var(--muted)" }}>{subtitle}</div> : null}
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close dialog">
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="px-5 py-4 overflow-auto scroll-thin">{children}</div>
        {footer ? (
          <div className="flex justify-end gap-2 px-5 py-3 border-t" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
            {footer}
          </div>
        ) : null}
      </div>
    </>
  );
}
