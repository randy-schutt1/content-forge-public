"use client";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Mail, Lock, Eye, EyeOff, AlertCircle, ArrowRight } from "lucide-react";
import { useState } from "react";
import { signInAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="lg" className="w-full mt-1" disabled={pending}>
      {pending ? "Signing in…" : "Sign in"}
      {!pending ? <ArrowRight size={16} /> : null}
    </Button>
  );
}

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState(signInAction, {});
  const [show, setShow] = useState(false);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={next} />

      {state?.error ? (
        <div className="flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          <AlertCircle size={14} />
          {state.error}
        </div>
      ) : null}

      <div>
        <label className="text-xs font-medium text-muted mb-1.5 block">Email</label>
        <div className="relative">
          <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            name="email"
            type="email"
            autoComplete="email"
            defaultValue="demo@example.com"
            placeholder="you@example.com"
            className="h-11 w-full rounded-xl border border-border bg-card-2 pl-9 pr-3 text-sm text-fg placeholder:text-faint focus:outline-none focus:border-accent/60"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-medium text-muted">Password</label>
          <a href="#" className="text-xs text-accent hover:underline">
            Forgot password?
          </a>
        </div>
        <div className="relative">
          <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            defaultValue="demo-password"
            placeholder="Enter your password"
            className="h-11 w-full rounded-xl border border-border bg-card-2 pl-9 pr-10 text-sm text-fg placeholder:text-faint focus:outline-none focus:border-accent/60"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-fg"
          >
            {show ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </div>

      <SubmitButton />

      <div className="flex items-center gap-3 py-1">
        <div className="h-px flex-1 bg-border" />
        <span className="text-[11px] text-faint">or continue with</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          className="h-10 rounded-xl border border-border bg-card-2 text-sm text-fg hover:bg-elevated flex items-center justify-center gap-2"
        >
          <span className="font-semibold text-[#ea4335]">G</span> Continue with Google
        </button>
        <button
          type="button"
          className="h-10 rounded-xl border border-border bg-card-2 text-sm text-fg hover:bg-elevated flex items-center justify-center gap-2"
        >
           Continue with Apple
        </button>
      </div>

      <p className="text-center text-xs text-muted pt-1">
        Don&apos;t have an account? <a href="#" className="text-accent hover:underline">Create one</a>
      </p>
    </form>
  );
}
