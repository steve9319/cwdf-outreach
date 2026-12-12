import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SettingsScreen } from "@/components/screens/admin-screens";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/admin/settings",
}));

vi.mock("@/components/providers/outreach-provider", () => ({
  useOutreach: () => ({
    view: {
      revoked: false,
      settings: {
        allowPasscodeSignIn: true,
        ageThresholds: [60, 65, 80],
        smallCellThreshold: 5,
        retentionMonths: 36,
        archiveAfterMonths: 24,
        noticeVersion: "test-2026-12",
        noticeText: "Fictitious notice",
        requireAdminMfa: true,
        raceReportingEnabled: false,
      },
    },
    session: {
      userId: "admin",
      role: "administrator",
      displayName: "Alicia Admin",
      email: "alicia.admin@example.test",
      accountStatus: "active",
    },
    loading: false,
    mode: "demo",
    updateSettings: async () => ({ ok: true }),
    resetFictitiousData: async () => ({ ok: true }),
  }),
}));

describe("settings sign-in method", () => {
  it("offers Test passcode only and Email invitation only as mutually exclusive choices", () => {
    const html = renderToStaticMarkup(createElement(SettingsScreen));
    expect(html).toContain("Test passcode only");
    expect(html).toContain("Email invitation only");
    expect(html).toContain("The email invitation form is hidden.");
    expect(html).toContain("The test passcode form is hidden.");
    expect(html).toContain('name="passcode-mode"');
    expect(html).toContain('value="on"');
    expect(html).toContain('value="off"');
    expect(html).toContain('checked=""');
    expect(html).not.toContain("Email invitation + Test passcode");
    expect(html).toContain("fictitious demo roles");
  });
});
