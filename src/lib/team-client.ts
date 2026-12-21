export type TeamSession = {
  workspaceId: string;
  company: string;
  accessCode: string;
  displayName: string;
  role: string;
};

export const TEAM_STORAGE_KEY = "flowpilot-team";
export const TEAM_EVENT = "flowpilot-team-change";
export const WORKSPACE_COOKIE = "fp_workspace";

/** Read the saved workspace session. Returns null on the server or when nothing is saved. */
export function readTeamSession(): TeamSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TEAM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TeamSession>;
    if (
      typeof parsed?.workspaceId !== "string" ||
      typeof parsed?.accessCode !== "string" ||
      typeof parsed?.displayName !== "string"
    ) {
      return null;
    }
    return {
      workspaceId: parsed.workspaceId,
      company: typeof parsed.company === "string" ? parsed.company : parsed.workspaceId,
      accessCode: parsed.accessCode,
      displayName: parsed.displayName,
      role: typeof parsed.role === "string" ? parsed.role : "",
    };
  } catch {
    return null;
  }
}

function writeCookie(value: string, maxAge: number): void {
  try {
    document.cookie = `${WORKSPACE_COOKIE}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  } catch {
    // cookies can be blocked; the session in localStorage still works
  }
}

function notify(): void {
  try {
    window.dispatchEvent(new Event(TEAM_EVENT));
  } catch {
    // ignore
  }
}

export function saveTeamSession(session: TeamSession): void {
  try {
    window.localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // storage can be blocked (private mode); the current tab still keeps the session in memory
  }
  writeCookie(session.workspaceId, 60 * 60 * 24 * 365);
  notify();
}

export function clearTeamSession(): void {
  try {
    window.localStorage.removeItem(TEAM_STORAGE_KEY);
  } catch {
    // ignore
  }
  writeCookie("", 0);
  notify();
}

/** Subscribe to session changes in this tab and in other tabs. Returns an unsubscribe function. */
export function subscribeTeamSession(listener: () => void): () => void {
  window.addEventListener(TEAM_EVENT, listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === TEAM_STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(TEAM_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Full shareable invite URL for a workspace. */
export function buildInviteLink(workspaceId: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/?workspace=${encodeURIComponent(workspaceId)}`;
}

export async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
