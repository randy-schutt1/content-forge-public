"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Archive,
  ArchiveRestore,
  Trash2,
  MoreHorizontal,
  Pencil,
  Bookmark,
  Star,
  ExternalLink,
  X,
  ListChecks,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search";
import {
  Field,
  Input,
  Textarea,
  Select,
  TagInput,
  Switch,
  Checkbox,
} from "@/components/ui/form";
import { CheckboxFilter, Pagination } from "@/components/ui/filters";
import { useUrlState } from "@/lib/hooks/use-url-state";
import { Tabs } from "@/components/ui/tabs";
import { PlatformBadge } from "@/components/ui/platform";
import { Modal, Drawer, Dropdown, MenuItem } from "@/components/ui/overlay";
import { EmptyState, toast, Spinner } from "@/components/ui/feedback";
import { FileUploader } from "@/components/ui/file-uploader";
import {
  createRecord,
  updateRecord,
  archiveRecord,
  restoreRecord,
  deleteRecord,
} from "@/server/actions/crud";
import {
  SWIPE_TYPES,
  PLATFORMS,
  PLATFORM_META,
  type Platform,
  type SwipeType,
} from "@/lib/constants";
import { titleCase, domainFromUrl } from "@/lib/utils";
import { format } from "date-fns";
import type { SwipeItem } from "@/lib/types";
import type { Lookups } from "@/server/queries";

const PATH = "/swipe-file";

const SORT_TABS = [
  { value: "recent", label: "Recent" },
  { value: "favorites", label: "Favorites" },
  { value: "az", label: "A–Z" },
];

const COLOR_SWATCHES = [
  "#7c5cff",
  "#3b82f6",
  "#22d3ee",
  "#34d399",
  "#2dd4bf",
  "#fbbf24",
  "#fb923c",
  "#f87171",
  "#e1306c",
  "#a78bfa",
];

const SWIPE_TYPE_TONE: Record<SwipeType, Parameters<typeof Badge>[0]["tone"]> = {
  hook: "violet",
  caption: "blue",
  layout: "cyan",
  screenshot: "teal",
  example: "green",
  thread: "amber",
  ad: "pink",
  other: "neutral",
};

function guessPlatform(domain: string | null): Platform | "" {
  if (!domain) return "";
  const d = domain.toLowerCase();
  if (d.includes("instagram")) return "instagram";
  if (d.includes("tiktok")) return "tiktok";
  if (d.includes("linkedin")) return "linkedin";
  if (d.includes("facebook") || d.includes("fb.")) return "facebook";
  if (d.includes("youtube") || d.includes("youtu.be")) return "youtube";
  if (d.includes("substack")) return "substack";
  if (d.includes("twitter") || d === "x.com" || d.endsWith(".x.com")) return "x";
  return "";
}

export function SwipeVault({
  items: initialItems,
  lookups,
  openNew = false,
}: {
  items: SwipeItem[];
  lookups: Lookups;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [f, setF] = useUrlState({
    q: "",
    type: [] as string[],
    platform: [] as string[],
    fav: false as boolean,
    archived: false as boolean,
    sort: "recent",
    page: 1,
    pageSize: 24,
  });
  const { q, type: typeF, platform: platformF, fav: favOnly, archived: showArchived, sort, page, pageSize } = f;
  const [modal, setModal] = useState<{ open: boolean; item?: SwipeItem | null }>({ open: openNew });
  const [detail, setDetail] = useState<SwipeItem | null>(null);

  const filtered = useMemo(() => {
    let rows = items.filter((i) => (showArchived ? Boolean(i.archived_at) : !i.archived_at));
    if (q.trim()) {
      const needle = q.toLowerCase();
      rows = rows.filter(
        (i) =>
          i.title.toLowerCase().includes(needle) ||
          (i.creator_name ?? "").toLowerCase().includes(needle) ||
          (i.why_it_works ?? "").toLowerCase().includes(needle) ||
          (i.description ?? "").toLowerCase().includes(needle) ||
          (i.domain ?? "").toLowerCase().includes(needle) ||
          i.tags.some((t) => t.toLowerCase().includes(needle)),
      );
    }
    if (typeF.length) rows = rows.filter((i) => typeF.includes(i.swipe_type));
    if (platformF.length) rows = rows.filter((i) => i.platform && platformF.includes(i.platform));
    if (favOnly) rows = rows.filter((i) => i.favorite);

    rows = [...rows].sort((a, b) => {
      if (sort === "az") return a.title.localeCompare(b.title);
      if (sort === "favorites") {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    return rows;
  }, [items, q, typeF, platformF, favOnly, showArchived, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const counts = useMemo(() => {
    const active = items.filter((i) => !i.archived_at);
    return {
      recent: active.length,
      favorites: active.filter((i) => i.favorite).length,
      az: active.length,
    };
  }, [items]);

  async function doArchive(id: string, restore = false) {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, archived_at: restore ? null : new Date().toISOString() } : i)),
    );
    setDetail((d) => (d && d.id === id ? { ...d, archived_at: restore ? null : new Date().toISOString() } : d));
    if (restore) await restoreRecord("swipe_items", id, PATH);
    else await archiveRecord("swipe_items", id, PATH);
    toast(restore ? "Restored" : "Archived");
    router.refresh();
  }
  async function doDelete(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
    if (detail?.id === id) setDetail(null);
    await deleteRecord("swipe_items", id, PATH);
    toast("Deleted");
    router.refresh();
  }
  async function toggleFavorite(item: SwipeItem) {
    const next = !item.favorite;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, favorite: next } : i)));
    setDetail((d) => (d && d.id === item.id ? { ...d, favorite: next } : d));
    await updateRecord("swipe_items", item.id, { favorite: next }, PATH);
    router.refresh();
  }

  const hasFilters = typeF.length || platformF.length || favOnly;

  return (
    <PageContainer>
      <PageHeader
        title="Swipe File / Inspiration Vault"
        subtitle="Save and organize the hooks, captions, visuals, ads, and works that inspire you."
        icon={<Bookmark size={18} />}
        actions={
          <Button variant="primary" onClick={() => setModal({ open: true, item: null })}>
            <Plus size={16} /> Add Item
          </Button>
        }
      />

      {/* Toolbar */}
      <Card className="p-3">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Tabs
              tabs={SORT_TABS.map((t) => ({ ...t, count: counts[t.value as keyof typeof counts] }))}
              value={sort}
              onChange={(v) => setF({ sort: v })}
              size="sm"
            />
            <div className="flex-1" />
            <SearchInput value={q} onChange={(v) => setF({ q: v })} placeholder="Search swipes…" className="w-full sm:w-64" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-faint flex items-center gap-1 mr-1">
              <ListChecks size={13} /> Filters
            </span>
            <CheckboxFilter
              label="Type"
              options={SWIPE_TYPES.map((s) => ({ value: s, label: titleCase(s) }))}
              selected={typeF}
              onChange={(v) => setF({ type: v })}
            />
            <CheckboxFilter
              label="Platform"
              options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_META[p].label }))}
              selected={platformF}
              onChange={(v) => setF({ platform: v })}
            />
            <Checkbox checked={favOnly} onChange={(v) => setF({ fav: v })} label="★ Favorites" />
            <div className="flex-1" />
            <Checkbox checked={showArchived} onChange={(v) => setF({ archived: v })} label="Show archived" />
            {hasFilters ? (
              <button
                onClick={() => setF({ type: [], platform: [], fav: false })}
                className="text-xs text-accent hover:underline flex items-center gap-1"
              >
                <X size={12} /> Clear
              </button>
            ) : null}
          </div>
        </div>
      </Card>

      {/* Grid */}
      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bookmark size={24} />}
            title={q || hasFilters ? "No matching swipes" : showArchived ? "No archived items" : "Your vault is empty"}
            description={
              q || hasFilters
                ? "Try adjusting your search or filters."
                : "Save your first piece of inspiration — a hook, caption, ad, or screenshot."
            }
            action={
              !showArchived ? (
                <Button variant="primary" size="sm" onClick={() => setModal({ open: true, item: null })}>
                  <Plus size={14} /> Add Item
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {pageRows.map((item) => (
              <SwipeCard
                key={item.id}
                item={item}
                onOpen={() => setDetail(item)}
                onEdit={() => setModal({ open: true, item })}
                onArchive={() => doArchive(item.id, Boolean(item.archived_at))}
                onDelete={() => doDelete(item.id)}
                onToggleFavorite={() => toggleFavorite(item)}
              />
            ))}
          </div>
          <div className="mt-4">
            <Pagination page={safePage} pageCount={pageCount} onPage={(p) => setF({ page: p })} total={filtered.length} pageSize={pageSize} onPageSize={(n) => setF({ pageSize: n })} />
          </div>
        </>
      )}

      {/* Detail drawer */}
      <SwipeDetailDrawer
        item={detail}
        onClose={() => setDetail(null)}
        onEdit={(item) => {
          setDetail(null);
          setModal({ open: true, item });
        }}
        onArchive={(item) => doArchive(item.id, Boolean(item.archived_at))}
        onDelete={(item) => doDelete(item.id)}
        onToggleFavorite={toggleFavorite}
      />

      {/* Create / edit */}
      <SwipeFormModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        initial={modal.item}
        onSaved={(row, editing) => {
          setItems((prev) => (editing ? prev.map((i) => (i.id === row.id ? row : i)) : [row, ...prev]));
        }}
      />
    </PageContainer>
  );
}

function SwipeCard({
  item,
  onOpen,
  onEdit,
  onArchive,
  onDelete,
  onToggleFavorite,
}: {
  item: SwipeItem;
  onOpen: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
}) {
  const headerBg = item.color
    ? `linear-gradient(135deg, ${item.color} 0%, color-mix(in oklab, ${item.color} 55%, #12121d) 100%)`
    : "linear-gradient(135deg, #2a2a40 0%, #161622 100%)";

  return (
    <Card className="overflow-hidden flex flex-col group cf-fade-in">
      {/* Header / thumbnail */}
      <button
        onClick={onOpen}
        className="relative block w-full text-left"
        style={{ height: 140 }}
      >
        {item.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.thumbnail_url} alt={item.title} className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full" style={{ background: headerBg }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
        <div className="absolute top-2 left-2 flex items-center gap-1.5">
          <Badge tone={SWIPE_TYPE_TONE[item.swipe_type]}>{titleCase(item.swipe_type)}</Badge>
          {item.platform ? <PlatformBadge platform={item.platform} size={18} /> : null}
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          className="absolute top-2 right-2 h-7 w-7 rounded-lg bg-black/40 backdrop-blur flex items-center justify-center text-white hover:bg-black/60"
          title={item.favorite ? "Unfavorite" : "Favorite"}
        >
          <Star size={14} className={item.favorite ? "fill-amber-400 text-amber-400" : "text-white/80"} />
        </button>
      </button>

      {/* Body */}
      <div className="p-3 flex flex-col gap-2 flex-1">
        <button onClick={onOpen} className="text-left">
          <p className="text-sm font-medium text-fg line-clamp-2">{item.title}</p>
          {item.creator_name ? <p className="text-xs text-muted mt-0.5 truncate">{item.creator_name}</p> : null}
        </button>
        {item.why_it_works ? (
          <div>
            <p className="text-[10px] uppercase tracking-wider text-faint font-semibold">Why it works</p>
            <p className="text-xs text-muted line-clamp-2">{item.why_it_works}</p>
          </div>
        ) : null}
        {item.tags.length ? (
          <div className="flex flex-wrap gap-1">
            {item.tags.slice(0, 4).map((t) => (
              <span key={t} className="rounded-md bg-card-2 px-1.5 py-0.5 text-[10px] text-muted">
                #{t}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* Footer */}
      <div className="px-3 py-2 border-t border-border flex items-center gap-2">
        <span className="text-[11px] text-faint truncate flex-1">{item.domain ?? "—"}</span>
        {item.url ? (
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-[11px] text-accent hover:underline"
          >
            <ExternalLink size={12} /> View
          </a>
        ) : null}
        <Dropdown
          trigger={
            <button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2">
              <MoreHorizontal size={16} />
            </button>
          }
        >
          {(close) => (
            <div onClick={close}>
              <MenuItem icon={<Pencil size={14} />} onClick={onEdit}>
                Edit
              </MenuItem>
              {item.archived_at ? (
                <MenuItem icon={<ArchiveRestore size={14} />} onClick={onArchive}>
                  Restore
                </MenuItem>
              ) : (
                <MenuItem icon={<Archive size={14} />} onClick={onArchive}>
                  Archive
                </MenuItem>
              )}
              <MenuItem icon={<Trash2 size={14} />} tone="danger" onClick={onDelete}>
                Delete
              </MenuItem>
            </div>
          )}
        </Dropdown>
      </div>
    </Card>
  );
}

function SwipeDetailDrawer({
  item,
  onClose,
  onEdit,
  onArchive,
  onDelete,
  onToggleFavorite,
}: {
  item: SwipeItem | null;
  onClose: () => void;
  onEdit: (item: SwipeItem) => void;
  onArchive: (item: SwipeItem) => void;
  onDelete: (item: SwipeItem) => void;
  onToggleFavorite: (item: SwipeItem) => void;
}) {
  return (
    <Drawer open={Boolean(item)} onClose={onClose} title="Swipe detail" width="max-w-xl">
      {item ? (
        <div className="p-5 space-y-5">
          <div
            className="rounded-xl h-32 w-full"
            style={{
              background: item.thumbnail_url
                ? `url(${item.thumbnail_url}) center/cover`
                : item.color
                  ? `linear-gradient(135deg, ${item.color} 0%, color-mix(in oklab, ${item.color} 55%, #12121d) 100%)`
                  : "linear-gradient(135deg, #2a2a40 0%, #161622 100%)",
            }}
          />
          <div>
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold text-fg">{item.title}</h3>
              <button
                onClick={() => onToggleFavorite(item)}
                className="shrink-0 h-8 w-8 rounded-lg border border-border bg-card-2 flex items-center justify-center hover:border-faint"
              >
                <Star size={16} className={item.favorite ? "fill-amber-400 text-amber-400" : "text-faint"} />
              </button>
            </div>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <Badge tone={SWIPE_TYPE_TONE[item.swipe_type]}>{titleCase(item.swipe_type)}</Badge>
              {item.platform ? <PlatformBadge platform={item.platform} size={18} /> : null}
              {item.archived_at ? <Badge tone="neutral">Archived</Badge> : null}
            </div>
          </div>

          {item.creator_name ? (
            <DetailRow label="Creator">{item.creator_name}</DetailRow>
          ) : null}
          {item.url ? (
            <DetailRow label="Source">
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-accent hover:underline break-all"
              >
                <ExternalLink size={13} /> {item.domain ?? item.url}
              </a>
            </DetailRow>
          ) : null}
          {item.description ? <DetailBlock label="Description">{item.description}</DetailBlock> : null}
          {item.why_it_works ? <DetailBlock label="Why it works">{item.why_it_works}</DetailBlock> : null}
          {item.notes ? <DetailBlock label="Notes">{item.notes}</DetailBlock> : null}
          {item.tags.length ? (
            <div>
              <p className="text-[11px] uppercase tracking-wider text-faint font-semibold mb-1.5">Tags</p>
              <div className="flex flex-wrap gap-1.5">
                {item.tags.map((t) => (
                  <span key={t} className="rounded-md bg-card-2 px-2 py-0.5 text-xs text-muted">
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          <p className="text-[11px] text-faint">Saved {format(new Date(item.created_at), "MMM d, yyyy")}</p>

          <div className="flex items-center gap-2 pt-2 border-t border-border">
            <Button variant="secondary" size="sm" onClick={() => onEdit(item)}>
              <Pencil size={14} /> Edit
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onArchive(item)}>
              {item.archived_at ? (
                <>
                  <ArchiveRestore size={14} /> Restore
                </>
              ) : (
                <>
                  <Archive size={14} /> Archive
                </>
              )}
            </Button>
            <Button variant="danger" size="sm" onClick={() => onDelete(item)} className="ml-auto">
              <Trash2 size={14} /> Delete
            </Button>
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 text-sm">
      <span className="text-[11px] uppercase tracking-wider text-faint font-semibold w-20 shrink-0">{label}</span>
      <span className="text-fg">{children}</span>
    </div>
  );
}
function DetailBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-faint font-semibold mb-1">{label}</p>
      <p className="text-sm text-muted whitespace-pre-wrap leading-relaxed">{children}</p>
    </div>
  );
}

function SwipeFormModal({
  open,
  onClose,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: SwipeItem | null;
  onSaved: (row: SwipeItem, editing: boolean) => void;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [form, setForm] = useState({
    url: initial?.url ?? "",
    domain: initial?.domain ?? "",
    title: initial?.title ?? "",
    swipe_type: (initial?.swipe_type ?? "hook") as SwipeType,
    platform: (initial?.platform ?? "") as Platform | "",
    creator_name: initial?.creator_name ?? "",
    why_it_works: initial?.why_it_works ?? "",
    description: initial?.description ?? "",
    notes: initial?.notes ?? "",
    tags: initial?.tags ?? [],
    color: initial?.color ?? COLOR_SWATCHES[0],
    favorite: initial?.favorite ?? false,
    thumbnail_url: initial?.thumbnail_url ?? null,
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function onUrlChange(url: string) {
    const domain = domainFromUrl(url);
    setForm((f) => {
      const guessed = guessPlatform(domain);
      return {
        ...f,
        url,
        domain,
        platform: f.platform || guessed,
      };
    });
  }

  // Best-effort prefill of EMPTY fields only — never overwrites user input.
  async function fetchMetadata() {
    const url = form.url.trim();
    if (!url || !/^https?:\/\//i.test(url)) return;
    setFetching(true);
    try {
      const res = await fetch("/api/metadata/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!data?.ok) {
        toast("Couldn't fetch — add details manually", "error");
        return;
      }
      setForm((f) => ({
        ...f,
        title: f.title || (data.title ?? ""),
        description: f.description || (data.description ?? ""),
        thumbnail_url: f.thumbnail_url || (data.image ?? null),
        platform: f.platform || (data.platform ?? ""),
        domain: f.domain || (data.domain ?? ""),
      }));
    } catch {
      toast("Couldn't fetch — add details manually", "error");
    } finally {
      setFetching(false);
    }
  }

  async function submit() {
    if (!form.title.trim()) {
      toast("Title is required", "error");
      return;
    }
    setSaving(true);
    // Metadata extraction is non-blocking by design — no network calls here.
    const payload = {
      title: form.title,
      swipe_type: form.swipe_type,
      url: form.url || null,
      domain: form.domain || (form.url ? domainFromUrl(form.url) : null),
      platform: form.platform || null,
      creator_name: form.creator_name || null,
      why_it_works: form.why_it_works || null,
      description: form.description || null,
      notes: form.notes || null,
      tags: form.tags,
      color: form.color || null,
      favorite: form.favorite,
      thumbnail_url: form.thumbnail_url ?? null,
    };
    try {
      if (editing && initial?.id) {
        const row = (await updateRecord("swipe_items", initial.id, payload, PATH)) as SwipeItem;
        onSaved(row, true);
        toast("Swipe updated");
      } else {
        const row = (await createRecord("swipe_items", payload, PATH, form.title)) as SwipeItem;
        onSaved(row, false);
        toast("Saved to vault");
      }
      router.refresh();
      onClose();
    } catch {
      toast("Something went wrong", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit swipe" : "Add to swipe file"}
      description={
        editing
          ? "Update the inspiration details."
          : "Paste a link and add context — capture what makes it work."
      }
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : editing ? "Save changes" : "Save swipe"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="URL" hint={form.domain ? `Detected domain: ${form.domain}` : "Paste the link you want to save"}>
          <div className="flex items-center gap-2">
            <Input
              value={form.url}
              onChange={(e) => onUrlChange(e.target.value)}
              onBlur={fetchMetadata}
              placeholder="https://instagram.com/p/…"
              autoFocus={!editing}
              className="flex-1"
            />
            <Button
              variant="secondary"
              size="sm"
              type="button"
              onClick={fetchMetadata}
              disabled={fetching || !form.url.trim()}
            >
              {fetching ? <Spinner size={14} /> : "Fetch"}
            </Button>
          </div>
          {fetching ? <p className="mt-1 text-[11px] text-faint">Fetching…</p> : null}
        </Field>
        <Field label="Title">
          <Input
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="e.g. Contrarian hook about morning routines"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <Select value={form.swipe_type} onChange={(e) => set("swipe_type", e.target.value as SwipeType)}>
              {SWIPE_TYPES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Platform">
            <Select value={form.platform} onChange={(e) => set("platform", e.target.value as Platform | "")}>
              <option value="">— None —</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_META[p].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Creator">
          <Input
            value={form.creator_name}
            onChange={(e) => set("creator_name", e.target.value)}
            placeholder="Who made it?"
          />
        </Field>
        <Field label="Why it works">
          <Textarea
            value={form.why_it_works}
            onChange={(e) => set("why_it_works", e.target.value)}
            placeholder="What makes this effective?"
            className="min-h-16"
          />
        </Field>
        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="What is it?"
            className="min-h-16"
          />
        </Field>
        <Field label="Notes">
          <Textarea
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="Any extra context…"
            className="min-h-14"
          />
        </Field>
        <Field label="Tags">
          <TagInput value={form.tags} onChange={(v) => set("tags", v)} />
        </Field>
        <FileUploader
          label="Thumbnail"
          value={form.thumbnail_url}
          onChange={(url) => set("thumbnail_url", url)}
          bucket="content-forge-swipe-file"
          shape="wide"
        />
        <div className="grid grid-cols-2 gap-3 items-start">
          <Field label="Color">
            <div className="flex flex-wrap gap-1.5">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => set("color", c)}
                  className="h-7 w-7 rounded-lg border-2 transition-transform hover:scale-105"
                  style={{
                    background: c,
                    borderColor: form.color === c ? "#ecedf2" : "transparent",
                  }}
                  title={c}
                />
              ))}
            </div>
          </Field>
          <Field label="Favorite">
            <div className="flex items-center gap-2 h-9">
              <Switch checked={form.favorite} onChange={(v) => set("favorite", v)} />
              <span className="text-xs text-muted">{form.favorite ? "Starred" : "Not starred"}</span>
            </div>
          </Field>
        </div>
      </div>
    </Modal>
  );
}
