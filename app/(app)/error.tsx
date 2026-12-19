"use client";
import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/**
 * Route-segment error boundary for the authenticated app. Catches render/data
 * errors in any (app) page so a single failing screen doesn't blank the shell.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Surface for local debugging; production errors are also captured by Next.
    console.error("App route error:", error);
  }, [error]);

  return (
    <div className="flex items-center justify-center min-h-[60vh] p-6">
      <Card className="p-8 max-w-md w-full text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
          <AlertTriangle size={22} />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-fg">Something went wrong</h2>
          <p className="text-sm text-muted">
            This screen hit an error. Your data is safe — try again, or head back to the dashboard.
          </p>
        </div>
        {error.digest ? <p className="text-[11px] text-faint font-mono">ref: {error.digest}</p> : null}
        <div className="flex items-center justify-center gap-2 pt-1">
          <Button variant="primary" onClick={reset}>Try again</Button>
          <Button variant="secondary" onClick={() => (window.location.href = "/dashboard")}>Dashboard</Button>
        </div>
      </Card>
    </div>
  );
}
