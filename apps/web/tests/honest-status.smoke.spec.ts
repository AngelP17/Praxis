import { expect, test } from "playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("access_token", "demo-local-token");
    window.localStorage.setItem("user", JSON.stringify({ username: "operator", role: "agent", display_name: "Demo Operator" }));
  });
});

test("demo replays are labelled as demo data and never as a match", async ({ page, request }) => {
  const response = await request.post("/api/decisions/INC-4821/replay");
  expect(response.headers()["x-praxis-data"]).toBe("sample");
  const payload = await response.json();
  expect(payload.demo).toBe(true);
  expect(payload).not.toHaveProperty("determinism");
  expect(payload).not.toHaveProperty("replayed_hash");

  await page.goto("/replay/INC-4821");
  await expect(page.getByTestId("replay-state")).toHaveAttribute("data-state", "demo");
  await page.goto("/decision-center");
  await expect(page.getByTestId("replay-state")).toHaveAttribute("data-state", "demo");
});

test("every workbench page in the demo says that its data is sample data", async ({ page }) => {
  for (const path of ["/dashboard", "/audit", "/decision", "/console", "/command-center", "/incidents", "/platform", "/reports", "/assets"]) {
    await page.goto(path);
    await expect(page.getByTestId("sample-data-banner")).toBeVisible();
    await expect(page.getByText(/chain verified|L0 verified|live metrics nominal|Floci healthy/i)).toHaveCount(0);
  }
});

test("demo verification and health answers do not read as passes", async ({ request }) => {
  const verification = await (await request.post("/api/proofs/verify", { data: {} })).json();
  expect(verification.valid).toBeNull();
  const health = await (await request.get("/api/health/floci")).json();
  expect(JSON.stringify(health)).not.toContain("healthy");
});

test("the proof diff claims nothing before a comparison and catches an altered file", async ({ page }) => {
  await page.goto("/proof/diff");
  const [left, right] = [page.getByPlaceholder(/Paste proof JSON/).first(), page.getByPlaceholder(/Paste proof JSON/).last()];
  await left.fill('{"proof_hash":"sha256:1","value":1}');
  await right.fill('{"proof_hash":"sha256:1","value":2}');
  await expect(page.getByText(/same content/)).toHaveCount(0);
  await page.getByRole("button", { name: "Compare Proofs" }).click();
  await expect(page.getByText(/1 field differs, although both carry the same proof_hash/i)).toBeVisible();
  await right.fill('{"proof_hash":"sha256:1","value":1}');
  await page.getByRole("button", { name: "Compare Proofs" }).click();
  await expect(page.getByText(/same content/)).toBeVisible();
});
