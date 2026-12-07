import type { RoleKey } from "./rbac";

/**
 * Shared password for every demo identity. These accounts are seeded into the
 * local SQLite database so the sign-in form exercises the same credential flow
 * as a real deployment.
 */
export const DEMO_PASSWORD = "demo1234";

export type DemoAccount = {
  role: RoleKey;
  name: string;
  title: string;
  email: string;
  /** Which sign-in tab this account belongs to. */
  audience: "it" | "employee" | "external";
};

/**
 * ITAMS is currently scoped to IT Manager accounts, so only those identities are
 * offered on the sign-in screen. Other seeded users still exist as custodians.
 */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "manager",
    name: "IT Manager (demo)",
    title: "IT Manager — full console",
    email: "demo@alphamead.com",
    audience: "it",
  },
  {
    role: "head_of_it",
    name: "Chidi Okonkwo",
    title: "Head of IT",
    email: "chidi.okonkwo@alphamead.com",
    audience: "it",
  },
];

export function demoAccountForRole(role: RoleKey): DemoAccount | undefined {
  return DEMO_ACCOUNTS.find((account) => account.role === role);
}
