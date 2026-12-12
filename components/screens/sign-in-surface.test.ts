import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LandingPage } from "@/components/screens/sign-in";
import { OutreachProvider } from "@/components/providers/outreach-provider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
}));

function markup(passcodeSignInOffered: boolean, mode: "demo" | "supabase" = "supabase") {
  return renderToStaticMarkup(
    // React 19 types require `children` on the props object, while createElement still accepts it as the next argument.
    // @ts-expect-error children are passed as the third argument
    createElement(OutreachProvider, { mode }, createElement(LandingPage, { passcodeSignInOffered })),
  );
}

describe("sign-in screen exclusivity", () => {
  it("shows only the test passcode form when that method is active", () => {
    const html = markup(true);
    expect(html).toContain('data-testid="passcode-signin"');
    expect(html).toContain("Test passcode sign-in");
    expect(html).toContain("Test evaluation only.");
    expect(html).toContain('data-testid="passcode-role-volunteer"');
    expect(html).toContain('data-testid="passcode-role-coordinator"');
    expect(html).toContain('data-testid="passcode-role-administrator"');
    expect(html).toContain('id="test-passcode"');
    expect(html).toContain('type="password"');
    expect(html).toContain(">Sign in<");
    expect(html).not.toContain('data-testid="email-signin"');
    expect(html).not.toContain("Invitation sign-in");
    expect(html).not.toContain("Email me a code");
    expect(html).not.toContain('role="tablist"');
    expect(html).not.toContain("Fictitious demo roles");
  });

  it("shows only the email invitation form when passcode sign-in is off", () => {
    const html = markup(false);
    expect(html).toContain('data-testid="email-signin"');
    expect(html).toContain("Invitation sign-in");
    expect(html).toContain("Email me a code");
    expect(html).not.toContain('data-testid="passcode-signin"');
    expect(html).not.toContain("Test passcode sign-in");
    expect(html).not.toContain('id="test-passcode"');
    expect(html).not.toContain('role="tablist"');
  });

  it("keeps fictitious demo roles when Supabase is not connected", () => {
    const html = markup(true, "demo");
    expect(html).toContain("Fictitious demo roles");
    expect(html).toContain('data-testid="demo-volunteer"');
    expect(html).toContain('data-testid="demo-coordinator"');
    expect(html).toContain('data-testid="demo-admin"');
    expect(html).not.toContain('data-testid="passcode-signin"');
    expect(html).not.toContain('data-testid="email-signin"');
    expect(html).not.toContain('role="tablist"');
  });
});
