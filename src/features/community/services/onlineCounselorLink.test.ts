import { describe, expect, it } from "vitest";

import type { ApiCounselorLink } from "../../../services/api/inkoraApi";
import type { CommunityProfileRecord } from "../../storage/models/storage.types";
import { selectOnlineCounselorLink } from "./onlineCounselorLink";

const advisor: CommunityProfileRecord = {
  id: "advisor-1",
  name: "Advisor",
  code: "123456ABCD",
  canonicalCode: "123456ABCD",
  role: "advisor",
  createdAt: 1
};

const links: ApiCounselorLink[] = [
  {
    id: "pending-link",
    advisor_user_id: advisor.id,
    student_user_id: "student-pending",
    requested_by_user_id: "student-pending",
    status: "pending",
    created_at: "2026-01-01T00:00:00.000Z",
    advisor_name: advisor.name,
    student_name: "Waiting Student"
  },
  {
    id: "active-link",
    advisor_user_id: advisor.id,
    student_user_id: "student-1",
    requested_by_user_id: "student-1",
    status: "active",
    created_at: "2026-01-02T00:00:00.000Z",
    advisor_name: advisor.name,
    student_name: "Online Student"
  }
];

describe("online counselor link selection", () => {
  it("resolves the selected active D1 student for an advisor planner", () => {
    const selection = selectOnlineCounselorLink(links, advisor, "active-link");

    expect(selection?.link.id).toBe("active-link");
    expect(selection?.counterpart).toMatchObject({
      id: "student-1",
      name: "Online Student",
      role: "student"
    });
  });

  it("matches a student to their active advisor, not another linked user's record", () => {
    const student: CommunityProfileRecord = {
      ...advisor,
      id: "student-1",
      name: "Online Student",
      role: "student"
    };
    const selection = selectOnlineCounselorLink(links, student);

    expect(selection?.link.id).toBe("active-link");
    expect(selection?.counterpart).toMatchObject({
      id: advisor.id,
      name: advisor.name,
      role: "advisor"
    });
  });

  it("does not expose pending links as planner connections", () => {
    expect(selectOnlineCounselorLink(links.slice(0, 1), advisor)).toBeUndefined();
  });
});
