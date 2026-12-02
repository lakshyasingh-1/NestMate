import type { SupabaseClient } from "@supabase/supabase-js";

// Shape sent by the prototype app (public/prototype/index.html) after onboarding or a profile save.
export type PrototypeUser = {
  name?: string; age?: number; gender?: string; city?: string; who?: string;
  b?: [number, number]; locs?: string[];
  sb: number; sw: number; work: string; tidy: number;
  smk: number; drk: number; pet: string; gst: number; noi: number; food: string; exp: string;
  db?: string[]; womenOnly?: boolean;
};

export async function saveUser(sb: SupabaseClient, userId: string, u: PrototypeUser) {
  const profile = {
    name: (u.name || "").trim().slice(0, 30) || "New user",
    age: u.age && u.age >= 18 && u.age <= 60 ? u.age : null,
    gender: ["Woman", "Man", "Non-binary"].includes(u.gender || "") ? u.gender : null,
    who: ["Just me", "We’re a couple", "2 to 3 friends together"].includes(u.who || "") ? u.who : "Just me",
    city: u.city || null,
    localities: u.locs || [],
    budget_min: u.b?.[0] ?? null,
    budget_max: u.b?.[1] ?? null,
    women_only: !!u.womenOnly && u.gender === "Woman",
  };
  // Users cannot change their own id or verification flags, so we update or insert without upsert.
  const { data: existing, error: e0 } = await sb.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (e0) throw e0;
  const res = existing
    ? await sb.from("profiles").update(profile).eq("id", userId)
    : await sb.from("profiles").insert({ id: userId, ...profile });
  if (res.error) throw res.error;

  const l = await sb.from("lifestyle").upsert({
    user_id: userId, sleep_start: u.sb, sleep_end: u.sw, work: u.work, cleanliness: u.tidy,
    smoking: u.smk, drinking: u.drk, pets: u.pet, guests: u.gst, noise: u.noi, food: u.food, expense: u.exp,
  });
  if (l.error) throw l.error;

  const d1 = await sb.from("dealbreakers").delete().eq("user_id", userId);
  if (d1.error) throw d1.error;
  const rows = (u.db || []).slice(0, 5).map((field) => ({ user_id: userId, field }));
  if (rows.length) {
    const d2 = await sb.from("dealbreakers").insert(rows);
    if (d2.error) throw d2.error;
  }
}
