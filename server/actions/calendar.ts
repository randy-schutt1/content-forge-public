"use server";
import { revalidatePath } from "next/cache";
import { bulkUpdate, listRows, logActivity } from "@/lib/data/repo";
import { buildClearCalendarUpdate } from "@/lib/calendar/clear";

export type ClearCalendarResult = {
  cleared: number;
};

export async function clearCalendarSchedule(path = "/calendar"): Promise<ClearCalendarResult> {
  const items = await listRows("content_items");
  const { ids, patch } = buildClearCalendarUpdate(items);
  const cleared = await bulkUpdate("content_items", ids, patch);
  if (cleared > 0) {
    await logActivity("calendar_cleared", "content_items", null, `${cleared} scheduled items`);
  }
  revalidatePath(path);
  revalidatePath("/planner");
  revalidatePath("/dashboard");
  return { cleared };
}
