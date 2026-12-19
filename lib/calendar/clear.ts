export type ClearableCalendarItem = {
  id: string;
  scheduled_at: string | null;
  archived_at: string | null;
  deleted_at: string | null;
};

export function buildClearCalendarUpdate(items: ClearableCalendarItem[]) {
  return {
    ids: items
      .filter((item) => item.scheduled_at && !item.archived_at && !item.deleted_at)
      .map((item) => item.id),
    patch: {
      scheduled_at: null,
      day_number: null,
      status: "idea",
    },
  };
}
