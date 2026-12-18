import { redirect } from "next/navigation";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Page() {
  const store = await getStore();
  if (!store.settings.workspace) redirect("/");
  return <DashboardView />;
}
