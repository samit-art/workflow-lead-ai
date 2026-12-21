import { fail, ok, readBody, text } from "@/lib/api";
import {
  cleanName,
  createTeam,
  findTeam,
  hashAccessCode,
  recordJoin,
} from "@/lib/teams";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  action: "create" | "join";
  company: string;
  workspaceId: string;
  accessCode: string;
  displayName: string;
  role: string;
};

function normalizeId(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase().slice(0, 80) : "";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = normalizeId(url.searchParams.get("id"));
  if (!workspaceId) return fail("A workspace ID is required.", 400);

  const team = await findTeam(workspaceId);
  if (!team) return fail("Workspace not found. Check the invite link with your team lead.", 404);

  return ok({ exists: true, workspaceId: team.id, company: team.company });
}

export async function POST(request: Request) {
  const body = await readBody<Body>(request);
  const action = body.action;
  const accessCode = text(body.accessCode, 80);
  const displayName = cleanName(text(body.displayName, 80));
  const role = cleanName(text(body.role, 80));

  if (action !== "create" && action !== "join") {
    return fail("action must be \"create\" or \"join\".");
  }
  if (displayName.length < 2) return fail("Add your display name so the team knows who did what.");
  if (accessCode.length < 4) return fail("The Team Access Code must be at least 4 characters.");
  if (accessCode.length > 64) return fail("The Team Access Code must be 64 characters or fewer.");

  if (action === "create") {
    const company = cleanName(text(body.company, 80));
    if (company.length < 2) return fail("Add a company or team name.");

    const team = await createTeam({ company, accessCode, displayName, role: role || "Team lead" });
    return ok(
      {
        created: true,
        workspaceId: team.id,
        company: team.company,
        displayName,
        role: role || "Team lead",
      },
      201,
    );
  }

  const workspaceId = normalizeId(body.workspaceId);
  if (!workspaceId) return fail("Add the Workspace ID from your invite link.");

  const team = await findTeam(workspaceId);
  if (!team) return fail("Workspace not found. Check the Workspace ID or the invite link.", 404);
  if (hashAccessCode(accessCode) !== team.accessCodeHash) {
    return fail("Invalid Team Access Code for this workspace.", 401);
  }

  await recordJoin(team.id, displayName, role);
  return ok({
    created: false,
    workspaceId: team.id,
    company: team.company,
    displayName,
    role,
  });
}
