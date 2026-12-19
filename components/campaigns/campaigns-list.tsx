"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Archive,
  ArchiveRestore,
  Trash2,
  MoreHorizontal,
  Megaphone,
  CalendarRange,
  Clapperboard,
  X,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search";
import { CheckboxFilter } from "@/components/ui/filters";
import { useUrlState } from "@/lib/hooks/use-url-state";
import { PlatformRow } from "@/components/ui/platform";
import { Dropdown, MenuItem, Modal } from "@/components/ui/overlay";
import { EmptyState, Progress, toast } from "@/components/ui/feedback";
import { Field, Input, Textarea, Select, Checkbox } from "@/components/ui/form";
import {
  createRecord,
  archiveRecord,
  restoreRecord,
  deleteRecord,
} from "@/server/actions/crud";
import {
  CAMPAIGN_STATUSES,
  PLATFORMS,
  PLATFORM_META,
  type CampaignStatus,
  type Platform,
  type BadgeTone,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import { format } from "date-fns";
import type { Campaign, CampaignPost } from "@/lib/types";
import type { Lookups } from "@/server/queries";

const STATUS_TONE: Record<CampaignStatus, BadgeTone> = {
  planning: "violet",
  active: "green",
  paused: "amber",
  completed: "blue",
  archived: "neutral",
};

function fmt(d: string | null) {
  return d ? format(new Date(d), "MMM d") : null;
}

export function CampaignsList({
  campaigns: initial,
  posts,
  lookups,
  openNew = false,
}: {
  campaigns: Campaign[];
  posts: CampaignPost[];
  lookups: Lookups;
  openNew?: boolean;
}) {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState(initial);
  const [f, setF] = useUrlState({ q: "", status: [] as string[], archived: false as boolean });
  const { q, status: statusF, archived: showArchived } = f;
  const [modalOpen, setModalOpen] = useState(openNew);

  const postCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of posts) c[p.campaign_id] = (c[p.campaign_id] ?? 0) + 1;
    return c;
  }, [posts]);

  const filtered = useMemo(() => {
    let rows = campaigns.filter((c) => (showArchived ? true : !c.archived_at));
    if (q.trim()) {
      const needle = q.toLowerCase();
      rows = rows.filter(
        (c) =>
          c.name.toLowerCase().includes(needle) ||
          (c.goal ?? "").toLowerCase().includes(needle) ||
          c.tags.some((t) => t.toLowerCase().includes(needle)),
      );
    }
    if (statusF.length) rows = rows.filter((c) => statusF.includes(c.status));
    return rows;
  }, [campaigns, q, statusF, showArchived]);

  async function doArchive(id: string, restore = false) {
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, archived_at: restore ? null : new Date().toISOString() } : c,
      ),
    );
    if (restore) await restoreRecord("campaigns", id, "/campaigns");
    else await archiveRecord("campaigns", id, "/campaigns");
    toast(restore ? "Restored" : "Archived");
    router.refresh();
  }

  async function doDelete(id: string) {
    setCampaigns((prev) => prev.filter((c) => c.id !== id));
    await deleteRecord("campaigns", id, "/campaigns");
    toast("Deleted");
    router.refresh();
  }

  return (
    <PageContainer>
      <PageHeader
        title="Campaigns"
        subtitle="Coordinate multi-post pushes toward a goal or offer."
        icon={<Megaphone size={18} />}
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> New Campaign
          </Button>
        }
      />

      <div className="flex items-center gap-2 flex-wrap">
        <SearchInput
          value={q}
          onChange={(v) => setF({ q: v })}
          placeholder="Search campaigns…"
          className="w-full sm:w-64"
        />
        <CheckboxFilter
          label="Status"
          options={CAMPAIGN_STATUSES.map((s) => ({ value: s, label: titleCase(s) }))}
          selected={statusF}
          onChange={(v) => setF({ status: v })}
        />
        <Checkbox
          checked={showArchived}
          onChange={(v) => setF({ archived: v })}
          label="Show archived"
        />
        {statusF.length || q ? (
          <button
            onClick={() => setF({ status: [], q: "" })}
            className="text-xs text-accent hover:underline flex items-center gap-1"
          >
            <X size={12} /> Clear
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Megaphone size={24} />}
            title={q || statusF.length ? "No matching campaigns" : "No campaigns yet"}
            description={
              q || statusF.length
                ? "Try adjusting your search or filters."
                : "Spin up your first campaign to coordinate a content push."
            }
            action={
              <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
                <Plus size={14} /> New Campaign
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c) => {
            const count = postCounts[c.id] ?? 0;
            const target = c.target_posts ?? 0;
            const progress = target > 0 ? (count / target) * 100 : 0;
            const range = [fmt(c.start_date), fmt(c.end_date)].filter(Boolean).join(" – ");
            return (
              <Card
                key={c.id}
                onClick={() => router.push(`/campaigns/${c.id}`)}
                className={`p-4 flex flex-col gap-3 cursor-pointer hover:border-border-strong transition-colors group ${
                  c.archived_at ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/campaigns/${c.id}`}
                      className="text-sm font-semibold text-fg truncate hover:underline hover:text-accent block"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {c.name}
                    </Link>
                    {c.goal ? (
                      <p className="text-xs text-muted truncate mt-0.5">{c.goal}</p>
                    ) : null}
                  </div>
                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Badge tone={STATUS_TONE[c.status]}>{titleCase(c.status)}</Badge>
                    <Dropdown
                      trigger={
                        <button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2 opacity-0 group-hover:opacity-100">
                          <MoreHorizontal size={16} />
                        </button>
                      }
                    >
                      {(close) => (
                        <div onClick={close}>
                          {c.archived_at ? (
                            <MenuItem
                              icon={<ArchiveRestore size={14} />}
                              onClick={() => doArchive(c.id, true)}
                            >
                              Restore
                            </MenuItem>
                          ) : (
                            <MenuItem
                              icon={<Archive size={14} />}
                              onClick={() => doArchive(c.id)}
                            >
                              Archive
                            </MenuItem>
                          )}
                          <MenuItem
                            icon={<Trash2 size={14} />}
                            tone="danger"
                            onClick={() => doDelete(c.id)}
                          >
                            Delete
                          </MenuItem>
                        </div>
                      )}
                    </Dropdown>
                  </div>
                </div>

                {range ? (
                  <p className="text-xs text-faint flex items-center gap-1.5">
                    <CalendarRange size={13} /> {range}
                  </p>
                ) : null}

                {c.platforms.length ? (
                  <PlatformRow platforms={c.platforms} size={18} max={5} />
                ) : null}

                {c.visual_framework_id ? (
                  <span className="inline-flex items-center gap-1.5 self-start rounded-md border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] text-accent">
                    <Clapperboard size={12} />
                    {lookups.frameworks.find((f) => f.id === c.visual_framework_id)?.label ??
                      "Framework"}
                  </span>
                ) : null}

                <div className="mt-auto pt-1">
                  <div className="flex items-center justify-between text-[11px] text-faint mb-1">
                    <span>Posts</span>
                    <span className="tabular-nums">
                      {count}
                      {target > 0 ? ` / ${target}` : ""}
                    </span>
                  </div>
                  <Progress value={progress} />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CampaignFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        lookups={lookups}
      />
    </PageContainer>
  );
}

function CampaignFormModal({
  open,
  onClose,
  lookups,
}: {
  open: boolean;
  onClose: () => void;
  lookups: Lookups;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    goal: "",
    status: "planning" as CampaignStatus,
    start_date: "",
    end_date: "",
    platforms: [] as Platform[],
    target_posts: "",
    target_leads: "",
    offer_id: "",
    pillar_id: "",
    topic_id: "",
    visual_framework_id: "",
    description: "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  const topicOptions = form.pillar_id
    ? lookups.topics.filter((t) => t.pillar_id === form.pillar_id)
    : lookups.topics;

  function togglePlatform(p: Platform, on: boolean) {
    setForm((f) => ({
      ...f,
      platforms: on ? [...f.platforms, p] : f.platforms.filter((x) => x !== p),
    }));
  }

  async function submit() {
    if (!form.name.trim()) {
      toast("Name is required", "error");
      return;
    }
    setSaving(true);
    try {
      await createRecord(
        "campaigns",
        {
          name: form.name,
          goal: form.goal || null,
          status: form.status,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          platforms: form.platforms,
          target_posts: form.target_posts ? Number(form.target_posts) : null,
          target_leads: form.target_leads ? Number(form.target_leads) : null,
          offer_id: form.offer_id || null,
          pillar_id: form.pillar_id || null,
          topic_id: form.topic_id || null,
          visual_framework_id: form.visual_framework_id || null,
          description: form.description || null,
        },
        "/campaigns",
        form.name,
      );
      toast("Campaign created");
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
      title="New campaign"
      description="Define the goal, timeline, and targets — add posts in the builder."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : "Create campaign"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="e.g. Q3 Lead Magnet Launch"
            autoFocus
          />
        </Field>
        <Field label="Goal">
          <Input
            value={form.goal}
            onChange={(e) => set("goal", e.target.value)}
            placeholder="What is this campaign trying to achieve?"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status">
            <Select
              value={form.status}
              onChange={(e) => set("status", e.target.value as CampaignStatus)}
            >
              {CAMPAIGN_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Offer">
            <Select value={form.offer_id} onChange={(e) => set("offer_id", e.target.value)}>
              <option value="">— None —</option>
              {lookups.offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date">
            <Input
              type="date"
              value={form.start_date}
              onChange={(e) => set("start_date", e.target.value)}
            />
          </Field>
          <Field label="End date">
            <Input
              type="date"
              value={form.end_date}
              onChange={(e) => set("end_date", e.target.value)}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target posts">
            <Input
              type="number"
              value={form.target_posts}
              onChange={(e) => set("target_posts", e.target.value)}
              placeholder="0"
            />
          </Field>
          <Field label="Target leads">
            <Input
              type="number"
              value={form.target_leads}
              onChange={(e) => set("target_leads", e.target.value)}
              placeholder="0"
            />
          </Field>
        </div>
        <Field label="Platforms">
          <div className="flex flex-wrap gap-2 pt-1">
            {PLATFORMS.map((p) => (
              <Checkbox
                key={p}
                checked={form.platforms.includes(p)}
                onChange={(on) => togglePlatform(p, on)}
                label={PLATFORM_META[p].label}
              />
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pillar">
            <Select
              value={form.pillar_id}
              onChange={(e) => {
                set("pillar_id", e.target.value);
                set("topic_id", "");
              }}
            >
              <option value="">— None —</option>
              {lookups.pillars.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Topic">
            <Select value={form.topic_id} onChange={(e) => set("topic_id", e.target.value)}>
              <option value="">— None —</option>
              {topicOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field
          label="Visual framework"
          hint="Pick the format you'll use — a reminder when you produce posts."
        >
          <Select
            value={form.visual_framework_id}
            onChange={(e) => set("visual_framework_id", e.target.value)}
          >
            <option value="">— None —</option>
            {lookups.frameworks.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Description">
          <Textarea
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="Notes, angle, sequencing…"
            className="min-h-20"
          />
        </Field>
      </div>
    </Modal>
  );
}
