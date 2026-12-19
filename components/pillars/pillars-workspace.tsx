"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  MoreHorizontal,
  Layers,
  Target,
  AlertTriangle,
  MessageSquareWarning,
  Goal,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PriorityPill } from "@/components/ui/status";
import { ScoreRing } from "@/components/ui/score-ring";
import { UnderlineTabs } from "@/components/ui/tabs";
import { Dropdown, MenuItem, Modal } from "@/components/ui/overlay";
import { EmptyState, toast } from "@/components/ui/feedback";
import { Field, Input, Textarea, Select, TagInput } from "@/components/ui/form";
import { createRecord, updateRecord, deleteRecord } from "@/server/actions/crud";
import { PRIORITY_LEVELS } from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import type { Pillar, Topic, PainPoint, Objection } from "@/lib/types";
import type { Lookups } from "@/server/queries";

const PRESET_COLORS = ["#7c5cff", "#3b82f6", "#22d3ee", "#34d399", "#fbbf24", "#fb923c", "#f87171", "#ec4899"];
const TOPIC_STATUSES = ["active", "exploring", "paused"] as const;
const TOPIC_STATUS_TONE = { active: "green", exploring: "violet", paused: "neutral" } as const;

type Tab = "topics" | "pain_points" | "objections";

export function PillarsWorkspace({
  pillars: initialPillars,
  topics: initialTopics,
  painPoints: initialPainPoints,
  objections: initialObjections,
  lookups,
}: {
  pillars: Pillar[];
  topics: Topic[];
  painPoints: PainPoint[];
  objections: Objection[];
  lookups: Lookups;
}) {
  const router = useRouter();
  const [pillars, setPillars] = useState(initialPillars);
  const [topics, setTopics] = useState(initialTopics);
  const [painPoints, setPainPoints] = useState(initialPainPoints);
  const [objections, setObjections] = useState(initialObjections);
  const [selectedId, setSelectedId] = useState<string | null>(initialPillars[0]?.id ?? null);
  const [tab, setTab] = useState<Tab>("topics");

  const [pillarModal, setPillarModal] = useState<{ open: boolean; item?: Pillar | null }>({ open: false });
  const [topicModal, setTopicModal] = useState<{ open: boolean; item?: Topic | null }>({ open: false });
  const [painModal, setPainModal] = useState<{ open: boolean; item?: PainPoint | null }>({ open: false });
  const [objModal, setObjModal] = useState<{ open: boolean; item?: Objection | null }>({ open: false });

  const selected = useMemo(() => pillars.find((p) => p.id === selectedId) ?? null, [pillars, selectedId]);

  const pillarTopics = useMemo(() => topics.filter((t) => t.pillar_id === selectedId), [topics, selectedId]);
  const pillarPains = useMemo(() => painPoints.filter((p) => p.pillar_id === selectedId), [painPoints, selectedId]);
  const pillarObjs = useMemo(() => objections.filter((o) => o.pillar_id === selectedId), [objections, selectedId]);

  async function deleteTopic(id: string) {
    setTopics((prev) => prev.filter((t) => t.id !== id));
    await deleteRecord("topics", id, "/pillars");
    toast("Topic deleted");
    router.refresh();
  }
  async function deletePain(id: string) {
    setPainPoints((prev) => prev.filter((p) => p.id !== id));
    await deleteRecord("pain_points", id, "/pillars");
    toast("Pain point deleted");
    router.refresh();
  }
  async function deleteObj(id: string) {
    setObjections((prev) => prev.filter((o) => o.id !== id));
    await deleteRecord("objections", id, "/pillars");
    toast("Objection deleted");
    router.refresh();
  }

  return (
    <PageContainer>
      <PageHeader
        title="Pillars / Topics / Pain Points"
        subtitle="Organize the foundation of your content strategy — pillars, the topics under them, and the pains they solve."
        icon={<Layers size={18} />}
      />

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* LEFT — pillar list */}
        <Card className="w-full lg:w-80 shrink-0 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-border">
            <p className="text-sm font-semibold text-fg">Your Content Pillars</p>
            <p className="text-[11px] text-faint mt-0.5">{pillars.length} pillar{pillars.length === 1 ? "" : "s"}</p>
          </div>
          <div className="p-2 space-y-1.5 max-h-[60vh] overflow-y-auto">
            {pillars.length === 0 ? (
              <div className="p-4">
                <EmptyState icon={<Layers size={20} />} title="No pillars yet" description="Add your first content pillar." />
              </div>
            ) : (
              pillars.map((p) => {
                const active = p.id === selectedId;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`w-full text-left rounded-lg border p-3 transition-colors ${
                      active ? "border-accent/40 bg-accent/8" : "border-border bg-card-2 hover:border-border-strong"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="h-3 w-3 rounded-full shrink-0" style={{ background: p.color ?? "#7c5cff" }} />
                      <span className="font-medium text-fg text-sm flex-1 truncate">{p.name}</span>
                      {p.health_score != null ? (
                        <ScoreRing value={p.health_score} size={28} stroke={3} />
                      ) : null}
                    </div>
                    {p.description ? <p className="text-[11px] text-faint mt-1.5 line-clamp-2">{p.description}</p> : null}
                  </button>
                );
              })
            )}
          </div>
          <div className="p-2 border-t border-border">
            <Button variant="secondary" size="sm" className="w-full" onClick={() => setPillarModal({ open: true, item: null })}>
              <Plus size={14} /> Add Pillar
            </Button>
          </div>
        </Card>

        {/* RIGHT — workspace */}
        <div className="flex-1 w-full min-w-0">
          {!selected ? (
            <Card className="p-10">
              <EmptyState
                icon={<Layers size={24} />}
                title="No pillar selected"
                description="Create a content pillar to start organizing topics and pain points."
                action={<Button variant="primary" size="sm" onClick={() => setPillarModal({ open: true, item: null })}><Plus size={14} /> Add Pillar</Button>}
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {/* Header card */}
              <Card className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-start gap-4 justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="h-4 w-4 rounded-full shrink-0" style={{ background: selected.color ?? "#7c5cff" }} />
                      <h2 className="text-xl font-semibold text-fg truncate">{selected.name}</h2>
                    </div>
                    {selected.description ? <p className="text-sm text-muted mt-1.5 leading-relaxed">{selected.description}</p> : null}
                    {selected.tags.length ? (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {selected.tags.map((t) => <Badge key={t} tone="neutral">{t}</Badge>)}
                      </div>
                    ) : null}
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setPillarModal({ open: true, item: selected })}>
                    <Pencil size={14} /> Edit
                  </Button>
                </div>

                {/* Snapshot */}
                <div className="mt-4 flex items-center gap-4 rounded-xl border border-border bg-card-2 p-4">
                  <ScoreRing value={selected.health_score} size={64} stroke={5} label="Health" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] uppercase tracking-wide text-faint flex items-center gap-1.5"><Goal size={13} /> Pillar goal</p>
                    <p className="text-sm text-fg mt-1 leading-relaxed">{selected.goal || <span className="text-faint">No goal set yet.</span>}</p>
                    <div className="flex gap-4 mt-3 text-xs text-muted">
                      <span><span className="text-fg font-medium tabular-nums">{pillarTopics.length}</span> topics</span>
                      <span><span className="text-fg font-medium tabular-nums">{pillarPains.length}</span> pain points</span>
                      <span><span className="text-fg font-medium tabular-nums">{pillarObjs.length}</span> objections</span>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Tabs */}
              <Card className="overflow-hidden">
                <div className="px-3 pt-1">
                  <UnderlineTabs
                    tabs={[
                      { value: "topics", label: <span className="flex items-center gap-1.5"><Target size={14} /> Topics ({pillarTopics.length})</span> },
                      { value: "pain_points", label: <span className="flex items-center gap-1.5"><AlertTriangle size={14} /> Pain Points ({pillarPains.length})</span> },
                      { value: "objections", label: <span className="flex items-center gap-1.5"><MessageSquareWarning size={14} /> Objections ({pillarObjs.length})</span> },
                    ]}
                    value={tab}
                    onChange={(v) => setTab(v as Tab)}
                  />
                </div>

                <div className="p-4">
                  {/* TOPICS */}
                  {tab === "topics" ? (
                    <>
                      <div className="flex justify-between items-center mb-3">
                        <p className="text-sm text-muted">Topics under this pillar</p>
                        <Button variant="secondary" size="sm" onClick={() => setTopicModal({ open: true, item: null })}><Plus size={14} /> Add Topic</Button>
                      </div>
                      {pillarTopics.length === 0 ? (
                        <EmptyState icon={<Target size={22} />} title="No topics yet" description="Add a topic to explore under this pillar." />
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[520px] text-sm">
                            <thead>
                              <tr className="border-b border-border text-left text-xs text-faint">
                                <th className="py-2 px-2 font-medium">Topic</th>
                                <th className="py-2 px-2 font-medium w-28">Status</th>
                                <th className="py-2 px-2 font-medium w-24">Priority</th>
                                <th className="py-2 px-2 font-medium w-20 text-center">Content</th>
                                <th className="py-2 px-2 w-10"></th>
                              </tr>
                            </thead>
                            <tbody>
                              {pillarTopics.map((t) => (
                                <tr key={t.id} className="border-b border-border/60 hover:bg-card-2/50">
                                  <td className="py-2.5 px-2">
                                    <p className="text-fg font-medium">{t.name}</p>
                                    {t.description ? <p className="text-[11px] text-faint truncate max-w-sm">{t.description}</p> : null}
                                  </td>
                                  <td className="py-2.5 px-2"><Badge tone={TOPIC_STATUS_TONE[t.status]}>{titleCase(t.status)}</Badge></td>
                                  <td className="py-2.5 px-2"><PriorityPill priority={t.priority} /></td>
                                  <td className="py-2.5 px-2 text-center text-muted tabular-nums">{t.content_count}</td>
                                  <td className="py-2.5 px-2">
                                    <Dropdown trigger={<button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-card-2"><MoreHorizontal size={16} /></button>}>
                                      {(close) => (
                                        <div onClick={close}>
                                          <MenuItem icon={<Pencil size={14} />} onClick={() => setTopicModal({ open: true, item: t })}>Edit</MenuItem>
                                          <MenuItem icon={<Trash2 size={14} />} tone="danger" onClick={() => deleteTopic(t.id)}>Delete</MenuItem>
                                        </div>
                                      )}
                                    </Dropdown>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  ) : null}

                  {/* PAIN POINTS */}
                  {tab === "pain_points" ? (
                    <>
                      <div className="flex justify-between items-center mb-3">
                        <p className="text-sm text-muted">Pains your audience feels</p>
                        <Button variant="secondary" size="sm" onClick={() => setPainModal({ open: true, item: null })}><Plus size={14} /> Add Pain Point</Button>
                      </div>
                      {pillarPains.length === 0 ? (
                        <EmptyState icon={<AlertTriangle size={22} />} title="No pain points yet" description="Capture the problems your audience struggles with." />
                      ) : (
                        <div className="grid sm:grid-cols-2 gap-3">
                          {pillarPains.map((p) => (
                            <div key={p.id} className="rounded-xl border border-border bg-card-2 p-3.5 group">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-fg font-medium leading-snug">{p.title}</p>
                                <Dropdown trigger={<button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-elevated opacity-0 group-hover:opacity-100"><MoreHorizontal size={16} /></button>}>
                                  {(close) => (
                                    <div onClick={close}>
                                      <MenuItem icon={<Pencil size={14} />} onClick={() => setPainModal({ open: true, item: p })}>Edit</MenuItem>
                                      <MenuItem icon={<Trash2 size={14} />} tone="danger" onClick={() => deletePain(p.id)}>Delete</MenuItem>
                                    </div>
                                  )}
                                </Dropdown>
                              </div>
                              <div className="flex items-center gap-2 mt-2">
                                <PriorityPill priority={p.intensity} />
                                {p.audience ? <Badge tone="blue">{p.audience}</Badge> : null}
                              </div>
                              {p.description ? <p className="text-xs text-muted mt-2 leading-relaxed line-clamp-3">{p.description}</p> : null}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : null}

                  {/* OBJECTIONS */}
                  {tab === "objections" ? (
                    <>
                      <div className="flex justify-between items-center mb-3">
                        <p className="text-sm text-muted">Objections &amp; your responses</p>
                        <Button variant="secondary" size="sm" onClick={() => setObjModal({ open: true, item: null })}><Plus size={14} /> Add Objection</Button>
                      </div>
                      {pillarObjs.length === 0 ? (
                        <EmptyState icon={<MessageSquareWarning size={22} />} title="No objections yet" description="List the doubts that hold your audience back." />
                      ) : (
                        <div className="space-y-2.5">
                          {pillarObjs.map((o) => (
                            <div key={o.id} className="rounded-xl border border-border bg-card-2 p-3.5 group">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-fg font-medium leading-snug flex items-start gap-2">
                                  <MessageSquareWarning size={15} className="text-warning mt-0.5 shrink-0" /> {o.title}
                                </p>
                                <Dropdown trigger={<button className="h-7 w-7 rounded-md flex items-center justify-center text-faint hover:text-fg hover:bg-elevated opacity-0 group-hover:opacity-100"><MoreHorizontal size={16} /></button>}>
                                  {(close) => (
                                    <div onClick={close}>
                                      <MenuItem icon={<Pencil size={14} />} onClick={() => setObjModal({ open: true, item: o })}>Edit</MenuItem>
                                      <MenuItem icon={<Trash2 size={14} />} tone="danger" onClick={() => deleteObj(o.id)}>Delete</MenuItem>
                                    </div>
                                  )}
                                </Dropdown>
                              </div>
                              {o.response ? <p className="text-sm text-muted mt-2 leading-relaxed pl-6">{o.response}</p> : <p className="text-xs text-faint mt-2 pl-6">No response written yet.</p>}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : null}
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <PillarModal
        open={pillarModal.open}
        onClose={() => setPillarModal({ open: false })}
        initial={pillarModal.item}
        onSaved={(row, editing) => {
          setPillars((prev) => (editing ? prev.map((p) => (p.id === row.id ? row : p)) : [...prev, row]));
          if (!editing) setSelectedId(row.id);
        }}
      />
      {selected ? (
        <>
          <TopicModal
            open={topicModal.open}
            onClose={() => setTopicModal({ open: false })}
            initial={topicModal.item}
            pillarId={selected.id}
            onSaved={(row, editing) => setTopics((prev) => (editing ? prev.map((t) => (t.id === row.id ? row : t)) : [...prev, row]))}
          />
          <PainModal
            open={painModal.open}
            onClose={() => setPainModal({ open: false })}
            initial={painModal.item}
            pillarId={selected.id}
            onSaved={(row, editing) => setPainPoints((prev) => (editing ? prev.map((p) => (p.id === row.id ? row : p)) : [...prev, row]))}
          />
          <ObjectionModal
            open={objModal.open}
            onClose={() => setObjModal({ open: false })}
            initial={objModal.item}
            pillarId={selected.id}
            onSaved={(row, editing) => setObjections((prev) => (editing ? prev.map((o) => (o.id === row.id ? row : o)) : [...prev, row]))}
          />
        </>
      ) : null}
    </PageContainer>
  );
}

/* ───────────────────────── Modals ───────────────────────── */

function PillarModal({
  open,
  onClose,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Pillar | null;
  onSaved: (row: Pillar, editing: boolean) => void;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    color: initial?.color ?? PRESET_COLORS[0],
    goal: initial?.goal ?? "",
    health_score: initial?.health_score ?? 70,
    tags: initial?.tags ?? [],
  });
  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  async function submit() {
    if (!form.name.trim()) {
      toast("Name is required", "error");
      return;
    }
    setSaving(true);
    const payload = { ...form, description: form.description || null, goal: form.goal || null };
    try {
      const row = editing && initial?.id
        ? ((await updateRecord("pillars", initial.id, payload, "/pillars")) as Pillar)
        : ((await createRecord("pillars", payload, "/pillars", form.name)) as Pillar);
      onSaved(row, editing);
      toast(editing ? "Pillar updated" : "Pillar created");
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
      title={editing ? "Edit pillar" : "New pillar"}
      description="A pillar is a core theme that organizes your content."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create pillar"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. AI for Small Business" autoFocus />
        </Field>
        <Field label="Description">
          <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} className="min-h-16" />
        </Field>
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => set("color", c)}
                className={`h-8 w-8 rounded-full border-2 transition-transform ${form.color === c ? "border-fg scale-110" : "border-transparent"}`}
                style={{ background: c }}
                aria-label={c}
              />
            ))}
          </div>
        </Field>
        <Field label="Goal">
          <Textarea value={form.goal} onChange={(e) => set("goal", e.target.value)} placeholder="What should this pillar achieve?" className="min-h-14" />
        </Field>
        <Field label={`Health score — ${form.health_score}`}>
          <input
            type="range"
            min={0}
            max={100}
            value={form.health_score}
            onChange={(e) => set("health_score", Number(e.target.value))}
            className="w-full accent-accent"
          />
        </Field>
        <Field label="Tags">
          <TagInput value={form.tags} onChange={(v) => set("tags", v)} />
        </Field>
      </div>
    </Modal>
  );
}

function TopicModal({
  open,
  onClose,
  initial,
  pillarId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Topic | null;
  pillarId: string;
  onSaved: (row: Topic, editing: boolean) => void;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    status: initial?.status ?? "active",
    priority: initial?.priority ?? "medium",
    content_count: initial?.content_count ?? 0,
  });
  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  async function submit() {
    if (!form.name.trim()) {
      toast("Name is required", "error");
      return;
    }
    setSaving(true);
    const payload = { ...form, description: form.description || null, pillar_id: pillarId };
    try {
      const row = editing && initial?.id
        ? ((await updateRecord("topics", initial.id, payload, "/pillars")) as Topic)
        : ((await createRecord("topics", payload, "/pillars", form.name)) as Topic);
      onSaved(row, editing);
      toast(editing ? "Topic updated" : "Topic created");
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
      title={editing ? "Edit topic" : "New topic"}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create topic"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input value={form.name} onChange={(e) => set("name", e.target.value)} autoFocus />
        </Field>
        <Field label="Description">
          <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} className="min-h-16" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set("status", e.target.value as typeof form.status)}>
              {TOPIC_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => set("priority", e.target.value as typeof form.priority)}>
              {PRIORITY_LEVELS.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
            </Select>
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function PainModal({
  open,
  onClose,
  initial,
  pillarId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: PainPoint | null;
  pillarId: string;
  onSaved: (row: PainPoint, editing: boolean) => void;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    description: initial?.description ?? "",
    audience: initial?.audience ?? "",
    intensity: initial?.intensity ?? "medium",
    tags: initial?.tags ?? [],
  });
  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  async function submit() {
    if (!form.title.trim()) {
      toast("Title is required", "error");
      return;
    }
    setSaving(true);
    const payload = { ...form, description: form.description || null, audience: form.audience || null, pillar_id: pillarId };
    try {
      const row = editing && initial?.id
        ? ((await updateRecord("pain_points", initial.id, payload, "/pillars")) as PainPoint)
        : ((await createRecord("pain_points", payload, "/pillars", form.title)) as PainPoint);
      onSaved(row, editing);
      toast(editing ? "Pain point updated" : "Pain point created");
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
      title={editing ? "Edit pain point" : "New pain point"}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create pain point"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="The problem they feel…" autoFocus />
        </Field>
        <Field label="Description">
          <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} className="min-h-16" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Audience">
            <Input value={form.audience} onChange={(e) => set("audience", e.target.value)} placeholder="Who feels this?" />
          </Field>
          <Field label="Intensity">
            <Select value={form.intensity} onChange={(e) => set("intensity", e.target.value as typeof form.intensity)}>
              {PRIORITY_LEVELS.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Tags">
          <TagInput value={form.tags} onChange={(v) => set("tags", v)} />
        </Field>
      </div>
    </Modal>
  );
}

function ObjectionModal({
  open,
  onClose,
  initial,
  pillarId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Objection | null;
  pillarId: string;
  onSaved: (row: Objection, editing: boolean) => void;
}) {
  const router = useRouter();
  const editing = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    response: initial?.response ?? "",
  });
  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  async function submit() {
    if (!form.title.trim()) {
      toast("Objection is required", "error");
      return;
    }
    setSaving(true);
    const payload = { ...form, response: form.response || null, pillar_id: pillarId };
    try {
      const row = editing && initial?.id
        ? ((await updateRecord("objections", initial.id, payload, "/pillars")) as Objection)
        : ((await createRecord("objections", payload, "/pillars", form.title)) as Objection);
      onSaved(row, editing);
      toast(editing ? "Objection updated" : "Objection created");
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
      title={editing ? "Edit objection" : "New objection"}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create objection"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Objection">
          <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. I don't have time for this" autoFocus />
        </Field>
        <Field label="Your response">
          <Textarea value={form.response} onChange={(e) => set("response", e.target.value)} placeholder="How you address it…" className="min-h-20" />
        </Field>
      </div>
    </Modal>
  );
}
