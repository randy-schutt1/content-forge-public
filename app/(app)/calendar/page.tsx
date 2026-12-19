import { listRows } from "@/lib/data/repo";
import { getLookups } from "@/server/queries";
import { CalendarBoard } from "@/components/calendar/calendar-board";

export default async function CalendarPage() {
  const [items, lookups] = await Promise.all([listRows("content_items"), getLookups()]);
  return <CalendarBoard items={items} lookups={lookups} />;
}
