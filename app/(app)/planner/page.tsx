import { listRows, listScheduledContentBetween } from "@/lib/data/repo";
import { PlannerBoard, type ExistingScheduledItem } from "@/components/planner/planner-board";
import { deriveTcthhPlannerSource } from "@/lib/planner/tcthh";

export default async function PlannerPage() {
  // Existing scheduled items from a week back through ~8 weeks out, so the
  // board can show calendar collisions for any start date the user picks.
  const from = new Date();
  from.setDate(from.getDate() - 7);
  const to = new Date();
  to.setDate(to.getDate() + 56);

  const [pillars, topics, hooks, ctas, scheduled, contentIdeas, contentItems] = await Promise.all([
    listRows("pillars"),
    listRows("topics"),
    listRows("hooks"),
    listRows("ctas"),
    listScheduledContentBetween(from.toISOString(), to.toISOString()),
    listRows("content_ideas"),
    listRows("content_items"),
  ]);
  const sortedPillars = [...pillars].sort((a, b) => a.name.localeCompare(b.name));
  const sortedTopics = [...topics].sort((a, b) => a.name.localeCompare(b.name));
  const existing: ExistingScheduledItem[] = scheduled.map((c) => ({
    id: c.id,
    title: c.title,
    scheduled_at: c.scheduled_at!,
    plannerKey: typeof (c.metadata as Record<string, unknown> | null)?.planner_key === "string"
      ? ((c.metadata as Record<string, unknown>).planner_key as string)
      : null,
  }));
  const tcthhSource = deriveTcthhPlannerSource(contentIdeas, contentItems);
  return <PlannerBoard pillars={sortedPillars} topics={sortedTopics} hooks={hooks} ctas={ctas} existing={existing} tcthhSource={tcthhSource} />;
}
