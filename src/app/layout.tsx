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
  const themeScript = `(function(){try{var t=localStorage.getItem('flowpilot-theme');if(t!=='dark'&&t!=='midnight')t='light';document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t==='light'?'light':'dark';}catch(e){document.documentElement.dataset.theme='light';}})();`;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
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
