import { getInsightsData } from "@/server/queries";
import { InsightsView } from "@/components/insights/insights-view";

export default async function InsightsPage() {
  const data = await getInsightsData();
  return <InsightsView data={data} />;
}
