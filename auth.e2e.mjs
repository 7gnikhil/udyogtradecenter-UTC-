// Local only. Build with NEXT_PUBLIC_SUPABASE_URL=https://auth-test.supabase.co
// and NEXT_PUBLIC_SUPABASE_ANON_KEY=testing-only, then start on port 3365.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const root = "http://localhost:3365/";
const mock = "https://auth-test.supabase.co";
try {
  for (const [width, mode] of [
    [390, "1"],
    [1366, "new"],
  ]) {
    const p = await browser.newPage({ viewport: { width, height: 850 } });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let enabled = true,
      requested,
      emails = 0;
    const user = {
      id: "demo",
      email: "owner@example.com",
      app_metadata: { provider: "google" },
      aud: "authenticated",
      role: "authenticated",
      user_metadata: {},
    };
    await p.route("**/*", async (r) => {
      const url = new URL(r.request().url());
      if (url.origin === new URL(root).origin) return r.continue();
      if (url.origin !== mock) return r.abort();
      switch (url.pathname) {
        case "/auth/v1/settings":
          return r.fulfill({ json: { external: { google: enabled } } });
        case "/auth/v1/authorize":
          requested = url.searchParams;
          return r.fulfill({ body: "Mock Google" });
        case "/auth/v1/otp":
          emails++;
          return r.fulfill({ json: {} });
        case "/auth/v1/user":
          return r.fulfill({ json: user });
        case "/rest/v1/companies":
          return r.fulfill({
            json: [
              { company_id: "example", name: "QA Works", slug: "qa-works" },
            ],
          });
        case "/rest/v1/members":
          return r.fulfill({ json: [{ email: user.email, role: "Head" }] });
        default:
          return r.fulfill({ json: [] });
      }
    });
    const destination = root + "?dashboard=" + mode;
    await p.goto(destination);
    await p.getByRole("button", { name: "Continue with Google" }).click();
    await p.waitForURL(mock + "/auth/v1/authorize**");
    assert.equal(requested.get("provider"), "google");
    assert.equal(requested.get("redirect_to"), destination);
    assert.equal(emails, 0);
    await p.goto(
      destination + "#error=access_denied&error_description=Cancelled",
    );
    await p.getByText(/Sign-in wasn’t completed/).waitFor();
    enabled = false;
    await p.goto(destination);
    await p.getByText("Email me a secure link").waitFor();
    assert.equal(await p.locator(".google-login").count(), 0);
    await p.getByLabel("Work email").fill(user.email);
    await p.getByText("Email me a secure link").click();
    await p.getByText("Check your inbox", { exact: true }).waitFor();
    assert.equal(emails, 1);
    const token = [
      "header",
      JSON.stringify({
        exp: Math.floor(Date.now() / 1000) + 3600,
        sub: user.id,
      }),
      "test",
    ]
      .map((x) => Buffer.from(x).toString("base64url"))
      .join(".");
    await p.goto("about:blank");
    await p.goto(
      root +
        "?dashboard=1#access_token=" +
        token +
        "&refresh_token=mock&token_type=bearer&expires_in=3600",
    );
    await p.getByText("Overview", { exact: true }).waitFor();
    await p.reload();
    await p.getByText("Overview", { exact: true }).waitFor();
    assert.equal(emails, 1);
    assert.deepEqual(errors, []);
    console.log(
      "PASS Google redirect, cancellation, email fallback and session reload",
      width,
    );
    await p.close();
  }
} finally {
  await browser.close();
}
