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

export async function assignSeat(formData: FormData): Promise<void> {
  const session = await requireCan("license:write");
  const assetId = str(formData, "assetId");
  const userId = str(formData, "userId");
  if (!assetId || !userId) throw new Error("License and user are required.");

  const license = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!license || license.assetType !== "SOFTWARE") throw new Error("Unknown software licence.");

  const active = await prisma.licenseAssignment.count({ where: { assetId, status: "ACTIVE" } });
  if (license.seats && active >= license.seats) {
    throw new Error("No seats available on this licence pool.");
  }

  const existing = await prisma.licenseAssignment.findFirst({
    where: { assetId, userId, status: "ACTIVE" },
  });
  if (existing) throw new Error("This user already holds a seat on this licence.");

  const seat = await prisma.licenseAssignment.create({
    data: { assetId, userId, status: "ACTIVE", lastActiveAt: new Date() },
  });

  await prisma.asset.update({
    where: { id: assetId },
    data: { assignedSeats: active + 1 },
  });

  await writeAudit({
    entityType: "SoftwareLicense",
    entityId: seat.id,
    action: "SEAT_ASSIGNED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    after: { assetId, userId, assignedSeats: active + 1 },
  });

  revalidatePath("/licenses");
  revalidatePath("/dashboard");
}

export async function reclaimSeat(formData: FormData): Promise<void> {
  const session = await requireCan("license:write");
  const assignmentId = str(formData, "assignmentId");
  if (!assignmentId) throw new Error("Missing seat assignment.");

  const seat = await prisma.licenseAssignment.findUnique({ where: { id: assignmentId } });
  if (!seat) throw new Error("Seat not found.");
  if (seat.status === "RECLAIMED") return;

  await prisma.licenseAssignment.update({
    where: { id: assignmentId },
    data: { status: "RECLAIMED" },
  });

  const active = await prisma.licenseAssignment.count({
    where: { assetId: seat.assetId, status: "ACTIVE" },
  });
  await prisma.asset.update({ where: { id: seat.assetId }, data: { assignedSeats: active } });

  await writeAudit({
    entityType: "SoftwareLicense",
    entityId: assignmentId,
    action: "SEAT_RECLAIMED",
    actorId: session.user.id,
    actorName: session.user.name,
    ip: await clientIp(),
    before: { status: seat.status },
    after: { status: "RECLAIMED", assignedSeats: active },
  });

  revalidatePath("/licenses");
  revalidatePath("/dashboard");
}
