"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { clientIp, requireCan } from "@/lib/guard";
import { writeAudit } from "@/lib/audit";

function str(fd: FormData, key: string): string | null {
  const v = fd.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  return v.trim();
}

export async function toggleOnboardingItem(formData: FormData): Promise<void> {
  const session = await requireCan("asset:write");
  const taskId = str(formData, "taskId");
  const index = Number(str(formData, "index") ?? "-1");
  if (!taskId || Number.isNaN(index) || index < 0) throw new Error("Missing task item.");

  const task = await prisma.onboardingTask.findUnique({ where: { id: taskId } });
  if (!task) throw new Error("Onboarding task not found.");

  const items = JSON.parse(task.itemsJson) as { label: string; done: boolean }[];
  if (!items[index]) throw new Error("Item not found.");
  items[index].done = !items[index].done;

  const complete = items.every((i) => i.done);
  await prisma.onboardingTask.update({
    where: { id: taskId },
    data: {
      itemsJson: JSON.stringify(items),
      status: complete ? "COMPLETE" : "IN_PROGRESS",
    },
  });

  await writeAudit({
    entityType: "OnboardingTask",
    entityId: taskId,
    action: "ONBOARDING_ITEM_UPDATED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { item: items[index].label, done: items[index].done, status: complete ? "COMPLETE" : "IN_PROGRESS" },
  });

  revalidatePath("/onboarding");
}

export async function recordDeviceReturn(formData: FormData): Promise<void> {
  const session = await requireCan("custody:write");
  const caseId = str(formData, "caseId");
  if (!caseId) throw new Error("Missing offboarding case.");

  const offboarding = await prisma.offboardingCase.findUnique({ where: { id: caseId } });
  if (!offboarding) throw new Error("Case not found.");
  if (offboarding.devicesReturned >= offboarding.devicesOutstanding) {
    throw new Error("All devices are already returned.");
  }

  await prisma.offboardingCase.update({
    where: { id: caseId },
    data: { devicesReturned: { increment: 1 } },
  });

  await writeAudit({
    entityType: "OffboardingCase",
    entityId: caseId,
    action: "DEVICE_RETURNED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { devicesReturned: offboarding.devicesReturned },
    after: { devicesReturned: offboarding.devicesReturned + 1 },
  });

  revalidatePath("/onboarding");
  revalidatePath("/dashboard");
}

export async function reclaimLicenseSeat(formData: FormData): Promise<void> {
  const session = await requireCan("license:write");
  const caseId = str(formData, "caseId");
  if (!caseId) throw new Error("Missing offboarding case.");

  const offboarding = await prisma.offboardingCase.findUnique({ where: { id: caseId } });
  if (!offboarding) throw new Error("Case not found.");
  if (offboarding.licensesReclaimed >= offboarding.licensesToReclaim) {
    throw new Error("All licence seats are already reclaimed.");
  }

  await prisma.offboardingCase.update({
    where: { id: caseId },
    data: { licensesReclaimed: { increment: 1 } },
  });

  await writeAudit({
    entityType: "OffboardingCase",
    entityId: caseId,
    action: "LICENSE_SEAT_RECLAIMED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { licensesReclaimed: offboarding.licensesReclaimed },
    after: { licensesReclaimed: offboarding.licensesReclaimed + 1 },
  });

  revalidatePath("/onboarding");
  revalidatePath("/dashboard");
}

export async function clearOffboarding(formData: FormData): Promise<void> {
  const session = await requireCan("asset:write");
  const caseId = str(formData, "caseId");
  if (!caseId) throw new Error("Missing offboarding case.");

  const offboarding = await prisma.offboardingCase.findUnique({ where: { id: caseId } });
  if (!offboarding) throw new Error("Case not found.");
  if (offboarding.devicesReturned < offboarding.devicesOutstanding) {
    throw new Error("Device return gate not satisfied.");
  }
  if (offboarding.licensesReclaimed < offboarding.licensesToReclaim) {
    throw new Error("Software seat reclamation gate not satisfied.");
  }

  await prisma.offboardingCase.update({
    where: { id: caseId },
    data: { status: "CLEARED", clearedAt: new Date() },
  });

  await writeAudit({
    entityType: "OffboardingCase",
    entityId: caseId,
    action: "OFFBOARDING_CLEARED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { status: offboarding.status },
    after: { status: "CLEARED" },
  });

  revalidatePath("/onboarding");
  revalidatePath("/dashboard");
}
