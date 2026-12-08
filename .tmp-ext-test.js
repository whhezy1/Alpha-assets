const fs = require("fs");
const { chromium } = require("playwright-core");
const env = {};
for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = /^([A-Z_]+)="?([^"]*)"?$/.exec(line.trim());
  if (m) env[m[1]] = m[2];
}
process.env.DATABASE_URL = env.DATABASE_URL;
const BASE = "http://localhost:3217";
const OUT = "C:\\Users\\AMG-ADMIN\\AppData\\Local\\Temp\\opencode";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login(email, password) {
  const res = await fetch(BASE + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const cookie = (res.headers.getSetCookie() || []).map((c) => c.split(";")[0]).join("; ");
  return { status: res.status, cookie };
}
const toCookies = (cookie) => cookie.split("; ").filter(Boolean).map((pair) => {
  const i = pair.indexOf("=");
  return { name: pair.slice(0, i), value: pair.slice(i + 1), domain: "localhost", path: "/" };
});

(async () => {
  const results = {};
  const { PrismaClient } = require("@prisma/client");
  const prisma = new PrismaClient();

  let admin = null;
  for (let i = 0; i < 20; i++) {
    try { admin = await login(env.ADMIN_EMAIL, env.ADMIN_PASSWORD); if (admin.status === 200) break; } catch {}
    await sleep(3000);
  }
  results.adminLogin = admin?.status;

  // Pre-clean any leftovers from a previous crashed run
  const stale = await prisma.externalUser.findMany({ where: { email: "test.holder@alphamead.com" } });
  for (const u of stale) {
    await prisma.auditLog.deleteMany({ where: { entityId: u.id } });
    await prisma.externalUser.delete({ where: { id: u.id } }).catch(() => {});
  }
  const staleAssets = await prisma.asset.findMany({ where: { name: "Ext Test Asset" } });
  for (const a of staleAssets) {
    await prisma.auditLog.deleteMany({ where: { assetId: a.id } });
    await prisma.custodyRecord.deleteMany({ where: { assetId: a.id } });
    await prisma.asset.delete({ where: { id: a.id } }).catch(() => {});
  }

  const browser = await chromium.launch({ channel: "msedge" });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addCookies(toCookies(admin.cookie));
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);

  // 1) Create external user at backend
  await page.goto(BASE + "/api-docs#external-users", { waitUntil: "commit" });
  await page.waitForSelector("#external-users", { timeout: 60000 });
  await page.waitForTimeout(2000);
  const backendText = await page.locator("body").innerText();
  results.sampleExternalVisible = backendText.includes("Funke Adeyemi");
  await page.locator("#external-users").getByRole("button", { name: /New external user/ }).click();
  await page.waitForSelector('[role="dialog"] input[name="firstName"]', { timeout: 30000 });
  const dlg = page.locator('[role="dialog"]');
  await dlg.locator('input[name="firstName"]').fill("Test");
  await dlg.locator('input[name="lastName"]').fill("Holder");
  await dlg.locator('input[name="email"]').fill("test.holder@alphamead.com");
  await dlg.locator('input[name="department"]').fill("Finance");
  await dlg.locator('select[name="gender"]').selectOption("Female");
  await dlg.locator('input[name="jobTitle"]').fill("Finance Officer");
  await dlg.getByRole("button", { name: /Create external user/ }).click();
  await page.waitForTimeout(4000);
  let body = await page.locator("body").innerText();
  results.createToast = body.includes("External user created successfully");
  results.externalRowVisible = body.includes("test.holder@alphamead.com");

  const extUser = await prisma.externalUser.findFirst({ where: { email: "test.holder@alphamead.com" } });
  results.extUserIdFound = Boolean(extUser);

  // 2) Register a fresh asset (unassigned) via main web
  await page.goto(BASE + "/assets", { waitUntil: "commit" });
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: /Register asset/i }).first().click();
  await page.waitForTimeout(800);
  await page.locator('input[name="name"]').fill("Ext Test Asset");
  const catVals = await page.locator('select[name="categoryId"] option').evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
  if (catVals[0]) await page.locator('select[name="categoryId"]').selectOption(catVals[0]);
  const siteVals = await page.locator('select[name="siteId"] option').evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
  if (siteVals[0]) await page.locator('select[name="siteId"]').selectOption(siteVals[0]);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForTimeout(6000);
  results.registerLandedOnAsset = /\/assets\/.+/.test(page.url());
  const testAsset = await prisma.asset.findFirst({ where: { name: "Ext Test Asset" }, orderBy: { createdAt: "desc" } });
  results.testAssetTag = testAsset?.tag ?? null;
  results.testAssetStatus = testAsset?.status ?? null;

  // 3) Custody handover to external user
  await page.goto(BASE + "/custody", { waitUntil: "commit" });
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: /New handover|Create handover/i }).first().click().catch(() => {});
  await page.waitForTimeout(1000);
  // asset select: choose our test asset by its tag option text
  const assetSelect = page.locator('select[name="assetId"]');
  if (await assetSelect.count()) {
    const opts = await assetSelect.locator("option").evaluateAll((els) => els.map((e) => ({ v: e.value, t: e.textContent })));
    const match = opts.find((o) => o.t.includes(testAsset.tag));
    if (match) await assetSelect.selectOption(match.v);
    results.custodyAssetOptions = opts.length;
  }
  const toSelect = page.locator('select[name="toUserId"]');
  if (extUser) await toSelect.selectOption(`ext:${extUser.id}`).catch(() => {});
  await page.locator('form button[type="submit"]').first().click().catch(() => {});
  await page.waitForTimeout(4000);
  body = await page.locator("body").innerText();
  results.handoverToast = body.includes("Handover started successfully") || body.includes("Handover created");
  await page.reload({ waitUntil: "commit" }).catch(() => {});
  await page.waitForTimeout(2500);
  body = await page.locator("body").innerText();
  results.pendingRowShowsHolder = body.includes("Test Holder");

  // 4) Sign custody (capture signature on behalf)
  const signBtn = page.getByRole("button", { name: /^Sign$/i }).first();
  if (await signBtn.count()) {
    await signBtn.first().click().catch(() => {});
    await page.waitForTimeout(1000);
    const canvas = page.locator("canvas").first();
    if (await canvas.count()) {
      const box = await canvas.boundingBox();
      if (box) {
        await page.mouse.move(box.x + 20, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 3, { steps: 10 });
        await page.mouse.up();
      }
      await page.locator('form:has(canvas) button[type="submit"]').first().click().catch(() => {});
      await page.waitForTimeout(5000);
    }
  }
  const afterSign = await prisma.asset.findUnique({ where: { id: testAsset?.id } });
  results.assetExternalCustodianAfterSign = afterSign?.externalCustodianId ?? null;
  results.assetCustodianAfterSign = afterSign?.custodianId ?? null;
  results.assetStatusAfterSign = afterSign?.status ?? null;

  // 5) Backend delete blocked while assigned
  await page.goto(BASE + "/api-docs#external-users", { waitUntil: "commit" });
  await page.waitForSelector("#external-users", { timeout: 60000 });
  await page.waitForTimeout(2000);
  page.once("dialog", (d) => d.accept());
  const row = page.locator("#external-users tr", { hasText: "test.holder@alphamead.com" });
  await row.getByRole("button", { name: /^Delete$/ }).click().catch(() => {});
  await page.waitForTimeout(4000);
  body = await page.locator("body").innerText();
  results.deleteBlockedWhileAssigned = body.includes("still holds");

  // 6) Return asset via DB-side custody return action simulation: set In Stock
  // (UI return flow is the same returnAsset action already covered by custody
  // regression; here unassign so delete can proceed)
  await prisma.asset.update({ where: { id: testAsset.id }, data: { status: "In Stock", externalCustodianId: null } });
  await prisma.custodyRecord.updateMany({ where: { assetId: testAsset.id, status: "PENDING" }, data: { status: "SIGNED" } });

  // 7) Delete external user now succeeds
  await page.reload({ waitUntil: "commit" }).catch(() => {});
  await page.waitForTimeout(2500);
  page.once("dialog", (d) => d.accept());
  const row2 = page.locator("#external-users tr", { hasText: "test.holder@alphamead.com" });
  await row2.getByRole("button", { name: /^Delete$/ }).click().catch(() => {});
  await page.waitForTimeout(4000);
  body = await page.locator("body").innerText();
  results.deleteToast = body.includes("External user deleted");
  const gone = await prisma.externalUser.findFirst({ where: { email: "test.holder@alphamead.com" } });
  results.externalUserGone = !gone;

  await page.screenshot({ path: OUT + "/shot-external-users.png" });
  await browser.close();

  // Final cleanup: test asset + its logs
  if (testAsset) {
    await prisma.auditLog.deleteMany({ where: { assetId: testAsset.id } });
    await prisma.custodyRecord.deleteMany({ where: { assetId: testAsset.id } });
    await prisma.asset.delete({ where: { id: testAsset.id } }).catch(() => {});
  }
  await prisma.$disconnect();
  console.log(JSON.stringify(results, null, 2));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
