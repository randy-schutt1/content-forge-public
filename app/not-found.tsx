import Link from "next/link";
import { Compass } from "lucide-react";

/** Global 404 for unmatched routes. */
export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-bg">
      <div className="text-center space-y-4 max-w-sm">
        <div className="mx-auto h-12 w-12 rounded-xl bg-card-2 border border-border flex items-center justify-center text-faint">
          <Compass size={22} />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-semibold text-fg">Page not found</h1>
          <p className="text-sm text-muted">That page doesn&apos;t exist or has moved.</p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
        >
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
