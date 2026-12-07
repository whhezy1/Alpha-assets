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

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "manager",
    name: "Demo Account",
    title: "IT Manager — full console",
    email: "demo@alphamead.com",
    audience: "it",
  },
  {
    role: "manager",
    name: "Chidi Okonkwo",
    title: "Head of IT",
    email: "chidi.okonkwo@alphamead.com",
    audience: "it",
  },
  {
    role: "engineer",
    name: "Amina Bello",
    title: "IT Support & Field Engineer",
    email: "amina.bello@alphamead.com",
    audience: "it",
  },
  {
    role: "site_lead",
    name: "Tunde Adeyemi",
    title: "Facility Lead — Ikoyi HQ",
    email: "tunde.adeyemi@alphamead.com",
    audience: "it",
  },
  {
    role: "finance",
    name: "Grace Mensah",
    title: "Procurement & Finance Officer",
    email: "grace.mensah@alphamead.com",
    audience: "it",
  },
  {
    role: "auditor",
    name: "Fatima Yusuf",
    title: "ISO Compliance Auditor",
    email: "fatima.yusuf@alphamead.com",
    audience: "it",
  },
  {
    role: "custodian",
    name: "Emeka Nwosu",
    title: "Facilities Coordinator (Employee)",
    email: "emeka.nwosu@alphamead.com",
    audience: "employee",
  },
  {
    role: "external",
    name: "Daniel Osei",
    title: "Facilities Contractor — PrimeServe",
    email: "daniel.osei@primeserve.example",
    audience: "external",
  },
];

export function demoAccountForRole(role: RoleKey): DemoAccount | undefined {
  return DEMO_ACCOUNTS.find((account) => account.role === role);
}
