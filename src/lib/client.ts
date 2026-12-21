import { readTeamSession } from "./team-client";

/** Workspace headers for the active team session, if any. Empty outside a team workspace. */
export function teamHeaders(): Record<string, string> {
  const session = readTeamSession();
  if (!session) return {};
  return {
    "x-fp-workspace": session.workspaceId,
    "x-fp-code": session.accessCode,
    "x-fp-member": encodeURIComponent(session.displayName),
  };
}

export async function apiGet<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store", headers: teamHeaders() });
  return parse<T>(response);
}

export async function apiSend<T>(
  url: string,
  method: "POST" | "PATCH",
  body?: unknown,
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...teamHeaders() },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  return parse<T>(response);
}

async function parse<T>(response: Response): Promise<T> {
  const raw = await response.text();
  let payload: unknown = null;
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = null;
    }
  }
  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload
        ? String((payload as { error: unknown }).error)
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return payload as T;
}

export function downloadBlob(filename: string, content: string, type = "text/csv;charset=utf-8"): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
