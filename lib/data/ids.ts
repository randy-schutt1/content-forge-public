/** Fixed identifiers for the demo workspace/user used in local dev mode. */
export const DEMO_WORKSPACE_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_USER_ID = "00000000-0000-4000-8000-0000000000aa";
export const DEMO_USER = {
  id: DEMO_USER_ID,
  name: "Demo Owner",
  email: "demo@example.com",
  role: "owner" as const,
  initials: "AR",
};
