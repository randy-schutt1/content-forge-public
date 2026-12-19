import { Spinner } from "@/components/ui/feedback";

/** Route-segment loading fallback for the authenticated app. */
export default function AppLoading() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex items-center gap-2 text-sm text-muted">
        <Spinner size={18} />
        Loading…
      </div>
    </div>
  );
}
