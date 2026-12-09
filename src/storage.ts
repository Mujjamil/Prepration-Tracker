import { createClient } from "@supabase/supabase-js";
import type { Tracker } from "./model";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim();
if (Boolean(url) !== Boolean(key))
  throw new Error("Set both Supabase environment variables in .env.local.");
export const cloud = url && key ? createClient(url, key) : null;

const localPrefix = "prepration-tracker:v1:tracker:";
const seedKey = "prepration-tracker:v1:initialized";
const revisions = new Map<string, number>();
type Row = { id: string; body: Tracker; version: number };

// Shared documents contain only content. Supply stable, tracker-scoped IDs and
// clean study state at the application boundary, including after a page reload.
function hydrate(body: Tracker, id: string): Tracker {
  return {
    id,
    title: body.title,
    theme: body.theme ?? "paper",
    lastSection: body.lastSection ?? "",
    phases: body.phases.map((phase, pi) => ({
      id: phase.id ?? `p-${pi}`,
      title: phase.title,
      sections: phase.sections.map((section, si) => ({
        id: section.id ?? `s-${pi}-${si}`,
        title: section.title,
        topics: section.topics.map((topic, ti) => ({
          id: topic.id ?? `t-${pi}-${si}-${ti}`,
          title: topic.title,
          number: topic.number ?? "",
          starred: topic.starred ?? false,
          done: topic.done ?? false,
          revise: topic.revise ?? false,
          notes: topic.notes ?? "",
          examples: topic.examples ?? [],
        })),
      })),
    })),
  };
}

function fromRow(row: Row) {
  revisions.set(row.id, row.version);
  return hydrate(row.body, row.id);
}

export function demoInitialized() {
  return localStorage.getItem(seedKey) === "1";
}

export function seedDemo(trackers: Tracker[]) {
  if (cloud || demoInitialized()) return;
  for (const t of trackers)
    localStorage.setItem(localPrefix + t.id, JSON.stringify(t));
  localStorage.setItem(seedKey, "1");
}

export async function listTrackers(): Promise<Tracker[]> {
  if (!cloud) {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(localPrefix))
      .map((k) => JSON.parse(localStorage.getItem(k)!) as Tracker);
  }
  const all: Tracker[] = [];
  const size = 200;
  for (let start = 0; ; start += size) {
    const { data, error } = await cloud
      .from("trackers")
      .select("id,body,version")
      .order("created_at")
      .order("id")
      .range(start, start + size - 1);
    if (error) throw error;
    all.push(...(data as Row[]).map(fromRow));
    if (data.length < size) return all;
  }
}

export async function saveTracker(tracker: Tracker): Promise<void> {
  if (!cloud) {
    localStorage.setItem(localPrefix + tracker.id, JSON.stringify(tracker));
    localStorage.setItem(seedKey, "1");
    return;
  }
  const revision = revisions.get(tracker.id);
  const request =
    revision === undefined
      ? cloud.from("trackers").insert({ id: tracker.id, body: tracker })
      : cloud
          .from("trackers")
          .update({ body: tracker })
          .eq("id", tracker.id)
          .eq("version", revision);
  const { data, error } = await request.select("version").maybeSingle();
  if (error && error.code !== "23505") throw error;
  if (data) {
    revisions.set(tracker.id, data.version as number);
    return;
  }
  // A completed write whose response was lost is safe to replay. A genuine
  // cross-device conflict must preserve the unsaved editor's contents.
  const existing = await cloud
    .from("trackers")
    .select("id,body,version")
    .eq("id", tracker.id)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (
    existing.data &&
    JSON.stringify(hydrate(existing.data.body, tracker.id)) ===
      JSON.stringify(hydrate(tracker, tracker.id))
  ) {
    revisions.set(tracker.id, existing.data.version);
    return;
  }
  throw new Error(
    "This tracker changed in another session. Keep a copy of your edits before reloading.",
  );
}

export async function deleteTracker(id: string): Promise<void> {
  if (!cloud) {
    localStorage.removeItem(localPrefix + id);
    return;
  }
  const query = cloud.from("trackers").delete().eq("id", id);
  const version = revisions.get(id);
  if (version !== undefined) query.eq("version", version);
  const { data, error } = await query.select("id").maybeSingle();
  if (error) throw error;
  if (!data) {
    const remaining = await cloud
      .from("trackers")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (remaining.error) throw remaining.error;
    if (remaining.data)
      throw new Error(
        "This tracker changed in another session. Reload before deleting it.",
      );
  }
  revisions.delete(id);
}

function sharingClient() {
  if (!cloud) throw new Error("Sharing requires a connected Supabase project.");
  return cloud;
}

export async function shareTracker(id: string): Promise<string> {
  const { data, error } = await sharingClient().rpc("share_tracker", {
    tracker_id: id,
  });
  if (error) throw error;
  return data as string;
}

export async function revokeShare(id: string): Promise<void> {
  const { error } = await sharingClient()
    .from("trackers")
    .update({ share_token: null })
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
}

export async function previewShare(token: string): Promise<Tracker> {
  const { data, error } = await sharingClient().rpc("preview_template", {
    link_token: token,
  });
  if (error) throw error;
  if (!data) throw new Error("This template link is unavailable.");
  return hydrate(data as Tracker, token);
}

export async function copyShare(
  token: string,
  copyId: string,
): Promise<Tracker> {
  const { data, error } = await sharingClient().rpc("copy_template", {
    link_token: token,
    copy_id: copyId,
  });
  if (error) throw error;
  return fromRow(data as Row);
}
