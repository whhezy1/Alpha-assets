import { cookies } from "next/headers";
import { prisma } from "./db";
import { ensureSeed } from "./seed";
import { getRole, type Permission, type RoleDefinition } from "./rbac";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  title: string | null;
  avatarHue: number;
  siteId: string | null;
  siteName: string | null;
  countryName: string | null;
  countryCode: string | null;
  businessUnitName: string | null;
};

export type Session = {
  user: SessionUser;
  role: RoleDefinition;
  can: (permission: Permission) => boolean;
};

export const ROLE_COOKIE = "itams_role";

export async function getSession(): Promise<Session | null> {
  await ensureSeed();
  const roleKey = (await cookies()).get(ROLE_COOKIE)?.value;
  if (!roleKey) return null;
  const role = getRole(roleKey);
  const user = await prisma.user.findFirst({
    where: { role: roleKey as string },
    include: { site: true, country: true, businessUnit: true },
  });
  if (!user) return null;

  const sessionUser: SessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    avatarHue: user.avatarHue,
    siteId: user.siteId,
    siteName: user.site?.name ?? null,
    countryName: user.country?.name ?? null,
    countryCode: user.country?.code ?? null,
    businessUnitName: user.businessUnit?.name ?? null,
  };

  return {
    user: sessionUser,
    role,
    can: (permission) => role.permissions.includes(permission),
  };
}
