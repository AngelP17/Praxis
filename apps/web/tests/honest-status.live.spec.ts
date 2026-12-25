import { expect, test, type Page } from "playwright/test";

const STUB = "http://127.0.0.1:4390";
const HASH_A = `sha256:${"a".repeat(64)}`;
const HASH_B = `sha256:${"b".repeat(64)}`;

async function setBackend(mode: "up" | "down" | "empty") {
  await fetch(`${STUB}/__mode?set=${mode}`);
}

const banner = (page: Page) => page.getByTestId("sample-data-banner");
const replayState = (page: Page) => page.getByTestId("replay-state");

test.beforeEach(async ({ page }) => {
  await setBackend("up");
  await page.addInitScript(() => {
    window.localStorage.setItem("access_token", "demo-local-token");
    window.localStorage.setItem("user", JSON.stringify({ username: "operator", role: "agent", display_name: "Operator" }));
  });
});

test.afterAll(() => setBackend("up"));

const replayCases = [
  { id: "1", state: "matched", label: "Hashes match", why: "the backend recomputed an equal hash" },
  { id: "2", state: "mismatch", label: "Hash mismatch", why: "the recomputed hash differs" },
  { id: "3", state: "mismatch", label: "Hash mismatch", why: "the backend says match but the hashes differ" },
  { id: "4", state: "not_replayed", label: "Not replayed", why: "the backend returned no recomputed hash" },
  { id: "TCK-1", state: "not_replayed", label: "Not replayed", why: "a ticket record only holds a stored hash" },
  { id: "INC-1", state: "not_replayed", label: "Not replayed", why: "an incident record only holds a stored hash" },
];

for (const { id, state, label, why } of replayCases) {
  test(`replay page ${id} reads "${label}": ${why}`, async ({ page }) => {
    await page.goto(`/replay/${id}`);
    await expect(replayState(page)).toHaveAttribute("data-state", state);
    await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    if (state !== "matched") await expect(page.getByText(/^(matched|hashes match)$/i)).toHaveCount(0);
    await expect(page.getByText(HASH_A).first()).toBeVisible();
    await expect(page.getByText(HASH_B)).toHaveCount(id === "2" || id === "3" ? 2 : 0);
    await expect(banner(page)).toHaveCount(0);
  });
}

test("a decision the backend marks as a sample reads as demo data", async ({ page }) => {
  await page.goto("/replay/9");
  await expect(replayState(page)).toHaveAttribute("data-state", "demo");
  await expect(page.getByText(/^(matched|hashes match)$/i)).toHaveCount(0);
  await expect(banner(page)).toBeVisible();
});

test("equal event hashes do not hide a decision that changed", async ({ page }) => {
  await page.goto("/replay/10");
  await expect(replayState(page)).toHaveAttribute("data-state", "changed");
  await expect(replayState(page)).toContainText("priority_score");
  await expect(page.getByText("Decision changed", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/^hashes match$/i)).toHaveCount(0);
});

test("a refused replay stays refused instead of turning into sample data", async ({ page, request }) => {
  const response = await request.post("/api/decisions/8/replay");
  expect(response.status()).toBe(401);
  expect(response.headers()["x-praxis-data"]).toBeUndefined();

  await page.goto("/replay/8");
  await expect(page.getByText("Replay unavailable")).toBeVisible();
  await expect(page.getByText(/sha256:/)).toHaveCount(0);
  await expect(banner(page)).toHaveCount(0);
});

test("replay page shows an outage and a missing decision as what they are", async ({ page }) => {
  await page.goto("/replay/5");
  await expect(page.getByText("Replay unavailable")).toBeVisible();
  await expect(page.getByText("Nothing was verified").first()).toBeVisible();

  await page.goto("/replay/6");
  await expect(page.getByText("Nothing to replay")).toBeVisible();

  await setBackend("down");
  await page.goto("/replay/1");
  await expect(page.getByText("Replay unavailable")).toBeVisible();
  await expect(page.getByText(/sha256:/)).toHaveCount(0);
  await expect(banner(page)).toHaveCount(0);
});

test("decision center names each replay result", async ({ page }) => {
  await page.goto("/decision-center");
  for (const [event, state, label] of [
    ["evt-live-1", "matched", "Hashes match"],
    ["evt-live-2", "mismatch", "Hash mismatch"],
    ["evt-live-3", "mismatch", "Hash mismatch"],
    ["evt-live-4", "not_replayed", "Not replayed"],
    ["evt-live-5", "unavailable", "Replay unavailable"],
  ]) {
    await page.getByRole("button", { name: new RegExp(event) }).click();
    await expect(replayState(page)).toHaveAttribute("data-state", state);
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: /evt-live-7/ }).click();
  await expect(page.getByText("No decision is recorded for this event.")).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

const listPages = [
  { path: "/decision-center", down: "Decision center unavailable", empty: "The backend has no events yet." },
  { path: "/audit", down: "Audit trail unavailable", empty: "The backend has not recorded any audit events yet." },
  { path: "/incidents", down: "Incidents unavailable", empty: "No incidents in the system." },
  { path: "/assets", down: "unavailable", empty: "The backend has no assets recorded yet." },
  { path: "/reports", down: "Reports unavailable", empty: "Queue Metrics" },
];

for (const { path, down, empty } of listPages) {
  test(`${path} shows no sample records in place of a live answer`, async ({ page }) => {
    await setBackend("empty");
    await page.goto(path);
    await expect(page.getByText(empty).first()).toBeVisible();
    await expect(banner(page)).toHaveCount(0);

    await setBackend("down");
    await page.goto(path);
    await expect(page.getByText(new RegExp(down, "i")).first()).toBeVisible();
    // The case picker in the sidebar is not page data, so only the main area is checked.
    await expect(page.getByRole("main").getByText(/INC-4821|evt-8f4a21|Press Line 3|chain verified/i)).toHaveCount(0);
    await expect(banner(page)).toHaveCount(0);
  });
}

test("incident and platform pages show an outage, not sample health", async ({ page }) => {
  await setBackend("down");
  await page.goto("/incidents/IR-2026-041");
  await expect(page.getByText("Incident detail unavailable")).toBeVisible();
  await page.goto("/platform");
  await expect(page.getByText("Platform overview unavailable")).toBeVisible();
  await expect(page.getByText("99.982%")).toHaveCount(0);
});

test("a proof the verifier rejects never reads as verified", async ({ page }) => {
  await page.goto("/proof/fieldlab_run_manufacturing_printer_gpo?pack=manufacturing-printer-gpo");
  await expect(page.getByText("Verification failed")).toBeVisible();
  await expect(page.getByText(/L0 verified/)).toHaveCount(0);
});

test("dashboard reports no live metrics when a request fails", async ({ page }) => {
  await page.route("**/api/tickets?limit=50", (route) => route.fulfill({ status: 503, body: "{}" }));
  await page.goto("/dashboard");
  await expect(page.getByText("no live metrics").first()).toBeVisible();
  await expect(page.getByText(/metrics nominal/)).toHaveCount(0);
});

test("console shows the unreachable Floci services the backend reports", async ({ page }) => {
  await page.goto("/console");
  const chip = page.getByRole("button", { name: /Floci unreachable/i });
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(page.getByText("not checked", { exact: true })).toBeVisible();

  await setBackend("down");
  await expect(page.getByRole("button", { name: /Floci unknown/i })).toBeVisible({ timeout: 20_000 });
});

test("a recommendation the backend refuses goes back to pending", async ({ page }) => {
  await page.goto("/recommendations");
  await page.getByRole("button", { name: "Accept" }).first().click();
  await expect(page.getByText("Not recorded")).toBeVisible();
  await expect(page.getByText("Recommendation accepted")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Accept" })).toHaveCount(3);
});
