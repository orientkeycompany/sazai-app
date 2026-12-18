import type { TFunction } from "i18next";

import { roleLabel } from "../roles";

const t = ((key: string) => `t:${key}`) as unknown as TFunction;

describe("roleLabel", () => {
  it("translates the three workspace roles", () => {
    expect(roleLabel("owner", t)).toBe("t:roleOwner");
    expect(roleLabel("admin", t)).toBe("t:ctRoleAdmin");
    expect(roleLabel("Member", t)).toBe("t:ctRoleMember");
  });

  it("shows a role it does not know as sent, rather than hiding it", () => {
    expect(roleLabel("billing", t)).toBe("billing");
  });
});
