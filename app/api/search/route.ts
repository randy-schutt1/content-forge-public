import { NextResponse } from "next/server";
import { listRows } from "@/lib/data/repo";
import type { EntityKey } from "@/lib/types";

export const dynamic = "force-dynamic";

type Group = {
  entity: EntityKey;
  group: string;
  label: (r: Record<string, unknown>) => string;
  subtitle: (r: Record<string, unknown>) => string;
  fields: string[]; // searchable fields (string or string[])
  href: (r: Record<string, unknown>) => string;
  perGroup?: number;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const arr = (v: unknown) => (Array.isArray(v) ? (v as unknown[]).map(String) : []);
const first = (...vals: unknown[]) => vals.map(str).find((s) => s.trim()) ?? "";

// Entity-driven search config. Each list page that has a detail route links to it;
// the rest deep-link to the list page where the record lives.
const GROUPS: Group[] = [
  {
    entity: "content_items", group: "Content", fields: ["title", "summary", "notes", "tags"],
    label: (r) => str(r.title), subtitle: (r) => first(r.summary, r.notes), href: (r) => `/content/${r.id}`,
  },
  {
    entity: "hooks", group: "Hooks", fields: ["title", "description", "examples", "notes", "tags"],
    label: (r) => str(r.title), subtitle: (r) => first(r.description, r.hook_type), href: (r) => `/hooks/${r.id}`,
  },
  {
    entity: "creators", group: "Creators", fields: ["name", "handle", "bio", "niche", "tags"],
    label: (r) => str(r.name), subtitle: (r) => first(r.handle, r.niche, r.bio), href: (r) => `/creators/${r.id}`,
  },
  {
    entity: "campaigns", group: "Campaigns", fields: ["name", "goal", "description", "tags"],
    label: (r) => str(r.name), subtitle: (r) => first(r.goal, r.description), href: (r) => `/campaigns/${r.id}`,
  },
  {
    entity: "series", group: "Series", fields: ["name", "description", "tags"],
    label: (r) => str(r.name), subtitle: (r) => first(r.description, r.cadence), href: (r) => `/series/${r.id}`,
  },
  {
    entity: "pillars", group: "Pillars", fields: ["name", "description", "tags"],
    label: (r) => str(r.name), subtitle: (r) => first(r.description, r.goal), href: () => `/pillars`,
  },
  {
    entity: "topics", group: "Topics", fields: ["name", "description"],
    label: (r) => str(r.name), subtitle: (r) => first(r.description), href: () => `/pillars`,
  },
  {
    entity: "trends", group: "Trends", fields: ["title", "summary", "category", "tags"],
    label: (r) => str(r.title), subtitle: (r) => first(r.summary, r.category), href: () => `/trends`,
  },
  {
    entity: "visual_frameworks", group: "Frameworks", fields: ["name", "description", "best_for", "tags"],
    label: (r) => str(r.name), subtitle: (r) => first(r.best_for, r.description), href: () => `/frameworks`,
  },
  {
    entity: "swipe_items", group: "Swipe File", fields: ["title", "description", "why_it_works", "creator_name", "tags"],
    label: (r) => str(r.title), subtitle: (r) => first(r.why_it_works, r.creator_name, r.description), href: () => `/swipe-file`,
  },
];

function matches(row: Record<string, unknown>, fields: string[], needle: string) {
  for (const f of fields) {
    const v = row[f];
    if (Array.isArray(v)) {
      if (arr(v).some((s) => s.toLowerCase().includes(needle))) return true;
    } else if (str(v).toLowerCase().includes(needle)) {
      return true;
    }
  }
  return false;
}

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") || "").trim().toLowerCase();
  if (q.length < 2) return NextResponse.json({ q, groups: [] });

  const results = await Promise.all(
    GROUPS.map(async (g) => {
      let rows: Record<string, unknown>[] = [];
      try {
        rows = (await listRows(g.entity)) as unknown as Record<string, unknown>[];
      } catch {
        return null; // an entity that errors shouldn't break the whole search
      }
      const hits = rows
        .filter((r) => matches(r, g.fields, q))
        .slice(0, g.perGroup ?? 6)
        .map((r) => ({ id: String(r.id), title: g.label(r), subtitle: g.subtitle(r), group: g.group, href: g.href(r) }));
      return hits.length ? { group: g.group, items: hits } : null;
    }),
  );

  const groups = results.filter(Boolean);
  const total = groups.reduce((n, g) => n + (g as { items: unknown[] }).items.length, 0);
  return NextResponse.json({ q, total, groups });
}
