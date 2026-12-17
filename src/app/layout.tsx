import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "FlowPilot AI — Workflow & Lead Automation",
  description:
    "AI workflow automation for enterprise partnership and support teams: lead follow-up, CRM enrichment, ticket triage and call summaries.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>
          <div className="app">
            <Sidebar />
            <div className="main">
              <Topbar />
              <main className="content">{children}</main>
            </div>
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}
