import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { PillarsWorkspace } from "@/components/pillars/pillars-workspace";

export default async function Page() {
  const [pillars, topics, painPoints, objections, lookups] = await Promise.all([
    listRows("pillars"),
    listRows("topics"),
    listRows("pain_points"),
    listRows("objections"),
    getLookups(),
  ]);
  return (
    <PillarsWorkspace
      pillars={pillars}
      topics={topics}
      painPoints={painPoints}
      objections={objections}
      lookups={lookups}
    />
  );
}
