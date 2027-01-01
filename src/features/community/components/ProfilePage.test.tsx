// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CommunityProfileRecord } from "../../storage/models/storage.types";
import type { CommunitySession } from "../services/communityService";
import { ProfilePage } from "./ProfilePage";

afterEach(cleanup);

const profile: CommunityProfileRecord = {
  id: "profile-1",
  name: "آزمایش",
  code: "123456ABCD",
  canonicalCode: "123456ABCD",
  role: "student",
  createdAt: 1
};

const session: CommunitySession = {
  account: {
    id: "account-1",
    normalizedEmail: "test@example.com",
    profileId: profile.id,
    createdAt: 1
  },
  profile
};

describe("ProfilePage appearance settings", () => {
  it("offers all five themes and applies a selected option", () => {
    const onThemeChange = vi.fn();
    render(
      <ProfilePage
        session={session}
        profile={profile}
        onProfileUpdated={vi.fn()}
        theme="spring"
        onThemeChange={onThemeChange}
      />
    );

    for (const name of ["بهاری", "پاییزی", "کهکشانی", "انرژی‌بخش", "دریای آرام"]) {
      expect(screen.getByRole("button", { name: new RegExp(name) })).toBeTruthy();
    }

    fireEvent.click(screen.getByRole("button", { name: /کهکشانی/ }));
    expect(onThemeChange).toHaveBeenCalledWith("galaxy");
  });
});
