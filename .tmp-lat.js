const fs = require("fs");
const env = {};
for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = /^([A-Z_]+)="?([^"]*)"?$/.exec(line.trim());
  if (m) env[m[1]] = m[2];
}
process.env.DATABASE_URL = env.DATABASE_URL;
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
async function timeit(label, fn) {
  const t0 = performance.now();
  const r = await fn();
  console.log(`${label}: ${Math.round(performance.now() - t0)}ms -> ${r}`);
}
(async () => {
  await timeit("SELECT 1 #1", async () => { await prisma.$queryRaw`SELECT 1`; return "ok"; });
  await timeit("SELECT 1 #2", async () => { await prisma.$queryRaw`SELECT 1`; return "ok"; });
  await timeit("user.count", async () => prisma.user.count());
  await timeit("asset.findMany select-lite", async () => (await prisma.asset.findMany({ select: { id: true, tag: true, name: true, status: true } })).length);
  await timeit("asset.findMany include cat+site", async () => (await prisma.asset.findMany({ include: { category: true, site: true } })).length);
  await timeit("20 counts parallel", async () => {
    const models = [prisma.user, prisma.asset, prisma.auditLog, prisma.site, prisma.country, prisma.businessUnit, prisma.assetCategory, prisma.vendor, prisma.purchaseOrder, prisma.custodyRecord, prisma.repairTicket, prisma.loanerCheckout, prisma.licenseAssignment, prisma.cycleCount, prisma.auditScan, prisma.variance, prisma.disposalRequest, prisma.onboardingTask, prisma.offboardingCase, prisma.integrationConnector];
    const rs = await Promise.all(models.map((m) => m.count()));
    return rs.reduce((a, b) => a + b, 0);
  });
  await timeit("20 counts sequential", async () => {
    const models = [prisma.user, prisma.asset, prisma.auditLog];
    let s = 0;
    for (const m of models) s += await m.count();
    return s + " (3 only)";
  });
  await prisma.$disconnect();
})();
