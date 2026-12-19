import { listRows } from "@/lib/data/repo";
import { StrategyDocs } from "@/components/strategy/strategy-docs";

export default async function StrategyPage() {
  const [docs, creators] = await Promise.all([listRows("strategy_docs"), listRows("creators", { includeArchived: true })]);
  const creatorNames = Object.fromEntries(creators.map((c) => [c.id, c.name]));
  const sorted = [...docs].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || a.position - b.position || a.title.localeCompare(b.title),
  );
  return <StrategyDocs docs={sorted} creatorNames={creatorNames} />;
}
