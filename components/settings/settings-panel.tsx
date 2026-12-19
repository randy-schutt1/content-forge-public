"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Settings as SettingsIcon, Sparkles, Database, RotateCcw, LogOut, User, Shield, ArrowRight, Download, Upload } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { toast } from "@/components/ui/feedback";
import { resetDemoData } from "@/server/actions/crud";
import { exportWorkspace, importWorkspace } from "@/server/actions/data-io";
import { updateAccountAction } from "@/server/actions/profile";
import { signOutAction } from "@/server/actions/auth";
import type { SessionUser } from "@/lib/auth";

export function SettingsPanel({ user, usingSupabase }: { user: SessionUser; usingSupabase: boolean }) {
  const router = useRouter();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pendingImport, setPendingImport] = useState<unknown | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user.name);
  const [workspaceName, setWorkspaceName] = useState(user.workspace_name);
  const [savingProfile, setSavingProfile] = useState(false);

  async function doSaveProfile() {
    if (!name.trim()) {
      toast("Name can't be empty", "error");
      return;
    }
    setSavingProfile(true);
    const fd = new FormData();
    fd.set("full_name", name.trim());
    fd.set("workspace_name", workspaceName.trim());
    const res = await updateAccountAction(undefined, fd);
    setSavingProfile(false);
    if (res.ok) {
      toast("Profile saved");
      router.refresh();
    } else {
      toast(res.error ?? "Could not save profile", "error");
    }
  }

  async function doReset() {
    setResetting(true);
    await resetDemoData("/settings");
    setResetting(false);
    setConfirmReset(false);
    toast("Demo data restored");
    router.refresh();
  }

  async function doExport() {
    setExporting(true);
    try {
      const { data } = await exportWorkspace();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 10);
      const a = document.createElement("a");
      a.href = url;
      a.download = `content-forge-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast("Backup exported");
    } catch {
      toast("Export failed", "error");
    } finally {
      setExporting(false);
    }
  }

  function onFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setPendingImport(parsed);
      } catch {
        toast("Invalid JSON file", "error");
      }
    };
    reader.onerror = () => toast("Could not read file", "error");
    reader.readAsText(file);
  }

  async function doImport() {
    if (pendingImport === null) return;
    setImporting(true);
    try {
      const res = await importWorkspace(pendingImport);
      if (res.ok) {
        toast(`Imported ${res.imported} records${res.skipped ? `, ${res.skipped} skipped` : ""}`);
        router.refresh();
      } else {
        toast(res.error ?? "Import failed", "error");
      }
    } catch {
      toast("Import failed", "error");
    } finally {
      setImporting(false);
      setPendingImport(null);
    }
  }

  return (
    <PageContainer>
      <PageHeader title="Settings" subtitle="Manage your account, data, and preferences." icon={<SettingsIcon size={18} />} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Account */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-4"><User size={15} className="text-accent" /> Account</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></Field>
            <Field label="Email"><Input value={user.email} disabled /></Field>
            <Field label="Role"><Input value={user.role} disabled className="capitalize" /></Field>
            <Field label="Workspace"><Input value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="Workspace name" /></Field>
          </div>
          <div className="mt-4">
            <Button variant="secondary" onClick={doSaveProfile} disabled={savingProfile}>
              {savingProfile ? "Saving…" : "Save profile"}
            </Button>
          </div>
        </Card>

        {/* Brand voice link */}
        <Card className="p-5 flex flex-col">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-2"><Sparkles size={15} className="text-accent" /> Brand Voice</h3>
          <p className="text-sm text-muted flex-1">Define your audience, tone, values, offers, banned words, and ethical boundaries that power integrity review.</p>
          <Link href="/settings/brand-voice" className="mt-4">
            <Button variant="secondary">Edit brand voice <ArrowRight size={15} /></Button>
          </Link>
        </Card>

        {/* Data source */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-3"><Database size={15} className="text-accent" /> Data Source</h3>
          <div className="flex items-center gap-2 rounded-lg bg-card-2 border border-border px-3 py-2.5">
            <span className={`h-2 w-2 rounded-full ${usingSupabase ? "bg-success" : "bg-warning"}`} />
            <span className="text-sm text-fg">{usingSupabase ? "Supabase (content_forge schema)" : "Local dev store (file-backed)"}</span>
          </div>
          <p className="text-xs text-muted mt-3">
            {usingSupabase
              ? "Connected to your Supabase project. All data is persisted with row-level security."
              : "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to switch to Supabase. Local data persists in .data/forge.json."}
          </p>
        </Card>

        {/* Data management */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-3"><Shield size={15} className="text-accent" /> Data Management</h3>
          <div className="space-y-2">
            <button onClick={() => setConfirmReset(true)} className="w-full flex items-center justify-between rounded-lg border border-border bg-card-2 px-3 py-2.5 hover:border-border-strong">
              <span className="flex items-center gap-2 text-sm"><RotateCcw size={15} className="text-warning" /> Reset to demo data</span>
              <ArrowRight size={14} className="text-faint" />
            </button>
            <form action={signOutAction}>
              <button type="submit" className="w-full flex items-center justify-between rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 hover:bg-danger/15">
                <span className="flex items-center gap-2 text-sm text-danger"><LogOut size={15} /> Sign out</span>
              </button>
            </form>
          </div>
        </Card>

        {/* Data portability */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-3"><Download size={15} className="text-accent" /> Data Portability</h3>
          <p className="text-xs text-muted mb-3">Export a full JSON backup of your workspace, or restore one. Imports merge records by id (existing rows are overwritten).</p>
          <div className="space-y-2">
            <button onClick={doExport} disabled={exporting} className="w-full flex items-center justify-between rounded-lg border border-border bg-card-2 px-3 py-2.5 hover:border-border-strong disabled:opacity-60">
              <span className="flex items-center gap-2 text-sm"><Download size={15} className="text-accent" /> {exporting ? "Exporting…" : "Export backup (JSON)"}</span>
              <ArrowRight size={14} className="text-faint" />
            </button>
            <button onClick={() => fileInputRef.current?.click()} className="w-full flex items-center justify-between rounded-lg border border-border bg-card-2 px-3 py-2.5 hover:border-border-strong">
              <span className="flex items-center gap-2 text-sm"><Upload size={15} className="text-accent" /> Import backup</span>
              <ArrowRight size={14} className="text-faint" />
            </button>
            <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={onFileSelected} />
          </div>
        </Card>
      </div>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset to demo data?"
        description="This replaces all current records with the original seed dataset. This cannot be undone."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
            <Button variant="danger" onClick={doReset} disabled={resetting}>{resetting ? "Resetting…" : "Reset data"}</Button>
          </>
        }
      >
        <p className="text-sm text-muted">All your content, hooks, creators, and other records will be reset to the demo seed.</p>
      </Modal>

      <Modal
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        title="Import this backup?"
        description="Records are merged into your workspace by id. Existing records with matching ids will be overwritten."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingImport(null)}>Cancel</Button>
            <Button variant="primary" onClick={doImport} disabled={importing}>{importing ? "Importing…" : "Import backup"}</Button>
          </>
        }
      >
        <p className="text-sm text-muted">New records are added and matching records are updated. Activity logs are not imported. This cannot be undone.</p>
      </Modal>
    </PageContainer>
  );
}
