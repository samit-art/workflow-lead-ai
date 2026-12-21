import { promises as fs } from "node:fs";
import path from "node:path";
import { createSeedStore } from "./seed";
import type { ActivityEvent, Store } from "./types";

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

type StoreGlobal = typeof globalThis & {
  __flowpilotStore?: { data: Store | null; chain: Promise<unknown>; loading: Promise<Store> | null };
};

const globalState = globalThis as StoreGlobal;
const state = (globalState.__flowpilotStore ??= {
  data: null,
  chain: Promise.resolve(),
  loading: null,
});

export function newId(prefix: string): string {
  const random = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
  return `${prefix}_${random.replace(/-/g, "").slice(0, 12)}`;
}

async function persist(store: Store): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  // Write then rename so a crash mid-write cannot leave a truncated JSON document
  // behind (which would otherwise be re-seeded on the next boot, losing the workspace).
  const temp = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(temp, JSON.stringify(store, null, 2), "utf8");
    await fs.rename(temp, STORE_PATH);
  } catch (error) {
    await fs.rm(temp, { force: true }).catch(() => undefined);
    throw error;
  }
}

async function loadStore(): Promise<Store> {
  let raw: string | null = null;
  try {
    raw = await fs.readFile(STORE_PATH, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }

  if (raw === null) {
    const seed = createSeedStore();
    state.data = seed;
    await persist(seed);
    return seed;
  }

  try {
    state.data = normalizeStore(JSON.parse(raw) as Store);
    return state.data;
  } catch {
    // Keep the damaged document instead of silently discarding the user's workspace.
    await fs.rename(STORE_PATH, `${STORE_PATH}.corrupt-${Date.now()}`).catch(() => undefined);
    const seed = createSeedStore();
    state.data = seed;
    await persist(seed);
    console.warn("[flowpilot] data/store.json could not be parsed; backed it up and re-seeded.");
    return seed;
  }
}

function normalizeStore(store: Store): Store {
  if (!store.teams || typeof store.teams !== "object" || Array.isArray(store.teams)) store.teams = {};
  return store;
}

export async function getStore(): Promise<Store> {
  if (state.data) return state.data;
  // Collapse concurrent cold starts onto one read so two requests cannot both seed.
  const pending = state.loading ?? (state.loading = loadStore());
  try {
    return await pending;
  } finally {
    if (state.loading === pending) state.loading = null;
  }
}

/** Serialised read-modify-write so concurrent API calls never clobber each other. */
export async function updateStore<T>(mutator: (store: Store) => T | Promise<T>): Promise<T> {
  const run = state.chain.then(async () => {
    const store = await getStore();
    const result = await mutator(store);
    store.updatedAt = new Date().toISOString();
    await persist(store);
    return result;
  });
  state.chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function resetStore(): Promise<Store> {
  return updateStore((store) => {
    const seed = createSeedStore();
    store.version = seed.version;
    store.settings = { demoMode: store.settings.demoMode, workspace: "demo" };
    store.leads = seed.leads;
    store.tickets = seed.tickets;
    store.meetings = seed.meetings;
    store.activity = seed.activity;
    store.teams ??= {};
    store.createdAt = seed.createdAt;
    return store;
  });
}

/** Start a fresh workspace with zero records so the user can add their own. */
export async function startEmptyStore(): Promise<Store> {
  return updateStore((store) => {
    const timestamp = new Date().toISOString();
    store.version = 1;
    store.settings = { demoMode: store.settings.demoMode, workspace: "empty" };
    store.leads = [];
    store.tickets = [];
    store.meetings = [];
    store.activity = [];
    store.teams ??= {};
    store.createdAt = timestamp;
    return store;
  });
}

export function logActivity(store: Store, event: Omit<ActivityEvent, "id" | "ts">): ActivityEvent {
  const entry: ActivityEvent = {
    id: newId("ac"),
    ts: new Date().toISOString(),
    ...event,
  };
  store.activity.unshift(entry);
  if (store.activity.length > 400) store.activity.length = 400;
  return entry;
}

export { STORE_PATH };
