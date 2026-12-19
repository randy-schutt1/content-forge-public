import { Badge } from "./badge";
import {
  CONTENT_STATUS_META,
  TREND_STATUS_META,
  INTEGRITY_STATUS_META,
  PRIORITY_META,
  type ContentStatus,
  type TrendStatus,
  type IntegrityStatus,
  type Priority,
} from "@/lib/constants";
import { titleCase } from "@/lib/utils";

export function ContentStatusPill({ status }: { status: ContentStatus }) {
  const meta = CONTENT_STATUS_META[status] ?? { label: titleCase(status), tone: "neutral" as const, dot: "#888" };
  return (
    <Badge tone={meta.tone} dot={meta.dot}>
      {meta.label}
    </Badge>
  );
}

export function TrendStatusPill({ status }: { status: TrendStatus }) {
  const meta = TREND_STATUS_META[status] ?? { label: titleCase(status), tone: "neutral" as const };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function IntegrityPill({ status }: { status: IntegrityStatus }) {
  const meta = INTEGRITY_STATUS_META[status] ?? { label: titleCase(status), tone: "neutral" as const };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function PriorityPill({ priority }: { priority: Priority }) {
  const meta = PRIORITY_META[priority] ?? { label: titleCase(priority), tone: "neutral" as const };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
