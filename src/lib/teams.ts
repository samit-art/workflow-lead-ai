import { createHash, randomBytes } from "node:crypto";
import { fail } from "./api";
import { getStore, updateStore } from "./store";
import type { Store, TeamWorkspace } from "./types";

export const WORKSPACE_HEADER = "x-fp-workspace";
export const CODE_HEADER = "x-fp-code";
export const MEMBER_HEADER = "x-fp-member";

export function normalizeAccessCode(code: string): string {
  return code.trim().toUpperCase();
}

export function hashAccessCode(code: string): string {
  return createHash("sha256").update(`flowpilot:${normalizeAccessCode(code)}`).digest("hex");
}

export function cleanName(value: string, max = 60): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
}

function randomSuffix(length = 6): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(length);
  let out = "";
  for (let index = 0; index < length; index += 1) {
    out += alphabet[bytes[index] % alphabet.length];
  }
  return out;
}

/** A readable workspace ID such as "youtube-creator-ops-k7m2xq". */
export function generateWorkspaceId(company: string, taken: Record<string, TeamWorkspace>): string {
  const base = slugify(company) || "team";
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = `${base}-${randomSuffix(6)}`;
    if (!taken[id]) return id;
  }
  return `team-${randomSuffix(10)}`;
}

/** A Store-shaped view over one team workspace. Mutating its arrays mutates the team record. */
export function teamView(base: Store, team: TeamWorkspace): Store {
  return {
    ...base,
    leads: team.leads,
    tickets: team.tickets,
    meetings: team.meetings,
    activity: team.activity,
  };
}

export type TeamContext = {
  /** Scoped store view for this request. */
  store: Store;
  /** Raw store (default workspace + all teams). */
  base: Store;
  /** Team workspace, or null for the demo / empty workspace. */
  team: TeamWorkspace | null;
  /** Display name of the active teammate, or null outside a team workspace. */
  actor: string | null;
  /** Persisting update against the same scope this request resolved to. */
  update: <T>(mutator: (store: Store) => T | Promise<T>) => Promise<T>;
};

export type ResolvedTeam = { ctx: TeamContext } | { fail: ReturnType<typeof fail> };

function decodeMember(value: string | null): string {
  if (!value) return "";
  try {
    return cleanName(decodeURIComponent(value));
  } catch {
    return cleanName(value);
  }
}

/**
 * Resolve the workspace for an API request from its headers.
 * No headers means the default demo / empty workspace. Team headers are checked
 * against the stored access-code hash before any data is returned.
 */
export async function resolveTeam(request: Request): Promise<ResolvedTeam> {
  const headers = request.headers;
  const workspaceId = (headers.get(WORKSPACE_HEADER) ?? "").trim().toLowerCase();

  if (!workspaceId) {
    const base = await getStore();
    return {
      ctx: {
        store: base,
        base,
        team: null,
        actor: null,
        update: (mutator) => updateStore(mutator),
      },
    };
  }

  const base = await getStore();
  const team = base.teams[workspaceId];
  if (!team) {
    return { fail: fail("Workspace not found. Ask your team lead for a new invite link.", 404) };
  }

  const code = headers.get(CODE_HEADER) ?? "";
  if (!code || hashAccessCode(code) !== team.accessCodeHash) {
    return { fail: fail("Invalid Team Access Code for this workspace.", 401) };
  }

  const actor = decodeMember(headers.get(MEMBER_HEADER)) || "Teammate";

  return {
    ctx: {
      store: teamView(base, team),
      base,
      team,
      actor,
      update: (mutator) =>
        updateStore((current) => {
          const target = current.teams[workspaceId];
          if (!target) throw new Error("Workspace not found");
          return mutator(teamView(current, target));
        }),
    },
  };
}

export async function createTeam(input: {
  company: string;
  accessCode: string;
  displayName: string;
  role: string;
}): Promise<TeamWorkspace> {
  const createdAt = new Date().toISOString();
  return updateStore((store) => {
    store.teams ??= {};
    const id = generateWorkspaceId(input.company, store.teams);
    const team: TeamWorkspace = {
      id,
      company: input.company,
      accessCodeHash: hashAccessCode(input.accessCode),
      createdAt,
      leads: [],
      tickets: [],
      meetings: [],
      activity: [],
    };
    store.teams[id] = team;
    return team;
  });
}

export async function findTeam(workspaceId: string): Promise<TeamWorkspace | null> {
  const store = await getStore();
  return store.teams[workspaceId] ?? null;
}

/** Record that a teammate joined; attributed to System so the audit log shows the team change. */
export async function recordJoin(workspaceId: string, displayName: string, role: string): Promise<void> {
  await updateStore((store) => {
    const team = store.teams[workspaceId];
    if (!team) return;
    team.activity.unshift({
      id: `ac_${randomBytes(6).toString("hex")}`,
      ts: new Date().toISOString(),
      kind: "system",
      actor: "System",
      title: `Teammate joined: ${displayName}`,
      detail: `${displayName}${role ? ` (${role})` : ""} joined the workspace with the Team Access Code.`,
      entityType: "workspace",
      entityId: team.id,
      entityLabel: team.company,
      minutesSaved: 0,
      mode: null,
    });
    if (team.activity.length > 400) team.activity.length = 400;
  });
}
