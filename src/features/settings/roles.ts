import type { TFunction } from "i18next";

const ROLE_KEY: Record<string, string> = { owner: "roleOwner", admin: "ctRoleAdmin", member: "ctRoleMember" };

/** A workspace role as the user reads it: translated for known roles, as sent for anything newer. */
export function roleLabel(role: string, t: TFunction): string {
  const key = ROLE_KEY[role.toLowerCase()];
  return key ? t(key) : role;
}
