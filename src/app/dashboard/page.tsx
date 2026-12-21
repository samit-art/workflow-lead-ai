import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { getStore } from "@/lib/store";
import { WORKSPACE_COOKIE } from "@/lib/team-client";

export const dynamic = "force-dynamic";

export default async function Page() {
  const jar = await cookies();
  const store = await getStore();
  const cookieWorkspace = jar.get(WORKSPACE_COOKIE)?.value ?? "";

  // A team cookie must point at a real workspace. Without a team cookie the
  // dashboard opens for the default demo / empty workspace once it has started.
  const teamExists = cookieWorkspace ? Boolean(store.teams[cookieWorkspace]) : false;
  if (cookieWorkspace) {
    if (!teamExists) redirect("/");
  } else if (!store.settings.workspace) {
    redirect("/");
  }

  return <DashboardView />;
}
