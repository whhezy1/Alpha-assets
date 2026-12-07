import { prisma } from "./db";
import { TABLES } from "./api-catalogue";

export type BackendStats = {
  tableCounts: Array<{ model: string; count: number }>;
  assetsByStatus: Array<{ status: string; count: number }>;
  usersByRole: Array<{ role: string; count: number }>;
  auditEvents24h: number;
  latestAuditAt: string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Live record counts for the backend showcase. Manager-only data — callers must gate this. */
export async function getBackendStats(): Promise<BackendStats> {
  const delegates: Record<string, { count: () => Promise<number> }> = {
    Country: prisma.country,
    BusinessUnit: prisma.businessUnit,
    Site: prisma.site,
    User: prisma.user,
    AssetCategory: prisma.assetCategory,
    Vendor: prisma.vendor,
    PurchaseOrder: prisma.purchaseOrder,
    Asset: prisma.asset,
    CustodyRecord: prisma.custodyRecord,
    RepairTicket: prisma.repairTicket,
    LoanerCheckout: prisma.loanerCheckout,
    LicenseAssignment: prisma.licenseAssignment,
    CycleCount: prisma.cycleCount,
    AuditScan: prisma.auditScan,
    Variance: prisma.variance,
    DisposalRequest: prisma.disposalRequest,
    AuditLog: prisma.auditLog,
    OnboardingTask: prisma.onboardingTask,
    OffboardingCase: prisma.offboardingCase,
    IntegrationConnector: prisma.integrationConnector,
  };

  const [counts, assetsByStatus, usersByRole, auditEvents24h, latest] = await Promise.all([
    Promise.all(
      TABLES.map(async (table) => ({
        model: table.model,
        count: await delegates[table.model].count(),
      })),
    ),
    prisma.asset.groupBy({ by: ["status"], _count: { _all: true }, orderBy: { status: "asc" } }),
    prisma.user.groupBy({ by: ["role"], _count: { _all: true }, orderBy: { role: "asc" } }),
    prisma.auditLog.count({ where: { createdAt: { gte: new Date(Date.now() - DAY_MS) } } }),
    prisma.auditLog.findFirst({ orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);

  return {
    tableCounts: counts,
    assetsByStatus: assetsByStatus.map((row) => ({ status: row.status, count: row._count._all })),
    usersByRole: usersByRole.map((row) => ({ role: row.role, count: row._count._all })),
    auditEvents24h,
    latestAuditAt: latest?.createdAt.toISOString() ?? null,
  };
}
