import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [390, 1366]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    p.setDefaultTimeout(18000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const root = "http://localhost:3345/";
    const click = (t) => p.getByText(t, { exact: true }).last().click();
    await p.goto(root + "?dashboard=new");
    await p.fill("[name=title]", "Demo Workshop");
    await click("Create workspace");
    async function nav(t) {
      await p.waitForSelector("nav", { state: "attached" });
      if (width < 900) await p.getByLabel("Toggle menu").click();
      await p.locator("nav").getByText(t, { exact: true }).click();
    }
    async function add(data) {
      await click("Add new");
      for (const [k, v] of Object.entries(data)) {
        const f = p.locator(".dialog [name=" + k + "]");
        if (await f.evaluate((x) => x.tagName === "SELECT"))
          await f.selectOption({ label: v });
        else await f.fill(v);
      }
      await click("Save");
      await p.locator(".overlay").waitFor({ state: "hidden" });
    }
    await nav("Inventory");
    for (const [SKU, Opening] of [
      ["R", "10"],
      ["F", "0"],
    ])
      await add({
        SKU,
        Name: SKU + " product",
        Unit: "pcs",
        Opening,
        Cost: "10",
        Reorder: "2",
      });
    await nav("Billing & stock");
    const field = (t) =>
      t === "Scan SKU"
        ? p.getByLabel(t)
        : p
            .locator(".trade label")
            .filter({ hasText: new RegExp("^" + t) })
            .locator("input,select");
    const submit = async () => {
      await click("Save document");
      await p.locator(".trade-print").waitFor();
    };
    await click("Print setup");
    await field("UPI ID").fill("demo@bank");
    await click("Save print settings");
    await click("New document");
    await field("Document").selectOption("Purchase bill");
    await field("Customer or supplier").fill("Supplies");
    await field("SKU").selectOption("R");
    await field("Quantity").fill("5");
    await field("Warehouse").fill("East");
    await field("Batch").fill("L1");
    await submit();
    await click("Warehouses");
    await p.getByText("R · East").waitFor();
    await p.locator(".trade-row").first().getByText("Label").click();
    await p.locator(".trade-print svg rect").first().waitFor();
    await click("Transfer stock");
    await field("Destination").fill("West");
    await field("SKU").selectOption("R");
    await field("Quantity").fill("2");
    await submit();
    await click("New document");
    await field("Document").selectOption("Invoices");
    await field("Scan SKU").fill("R");
    await click("Add SKU");
    await field("Quantity").fill("2");
    await submit();
    assert.ok(
      (await p.locator(".trade-print a").getAttribute("href")).includes(
        "am=23.60",
      ),
    );
    await click("Create Sales return");
    await field("Quantity").fill("1");
    await submit();
    await click("Tally XML");
    const dl = p.waitForEvent("download");
    await click("Export vouchers");
    const file = await (await dl).path();
    await field("Import Tally XML").setInputFiles({
      name: "export.xml",
      mimeType: "application/xml",
      buffer: await (await import("node:fs/promises")).readFile(file),
    });
    await p.getByText("Confirm import").waitFor();
    await click("Backup & sync");
    await p.getByLabel(/Enable automatic/).check();
    const save = p.waitForEvent("download");
    await click("Download backup");
    const backup = await (await save).path();
    await p.evaluate(() => {
      const k = localStorage.active;
      localStorage.setItem(
        k,
        JSON.stringify(
          JSON.parse(localStorage[k]).filter((r) => r.kind !== "Sales return"),
        ),
      );
    });
    await p.reload();
    await nav("Billing & stock");
    await click("Backup & sync");
    await field("Restore missing records").setInputFiles(backup);
    await click("Confirm import");
    await p.getByText("Records imported.").waitFor();
    await click("New document");
    await field("SKU").selectOption("R");
    await p.context().setOffline(true);
    await click("Save document");
    await p.getByText(/Queued on this device/).waitFor();
    await p.context().setOffline(false);
    await p.getByText("Offline documents synced.").waitFor();
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    await p.goto(root + "?dashboard=new");
    await p.fill("[name=title]", "Second Workshop");
    await click("Create workspace");
    await nav("Billing & stock");
    await click("Backup & sync");
    await field("Restore missing records").setInputFiles(backup);
    await p.getByText(/valid backup for this workspace/).waitFor();
    await click("Tally XML");
    await field("Import Tally XML").setInputFiles({
      name: "journal.xml",
      mimeType: "application/xml",
      buffer: await (await import("node:fs/promises")).readFile(file),
    });
    await click("Confirm import");
    await p.getByText("Records imported.").waitFor();
    await nav("Ledger");
    await p.getByText("Trial balance").waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS billing", width);
    await p.close();
  }
} finally {
  await b.close();
}
