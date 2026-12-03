# Alpha Mead IT Asset Management System (ITAMS)

## What's On Your Site

### Pages

- **Sign in** (`/`) — The entry point. A branded sign-in screen where you choose one of six demo roles to explore the system: IT Manager, Field Engineer, Site / Facility Lead, Procurement & Finance, Standard Employee (Custodian), or Compliance Auditor. The Alpha Mead name, logo, and tenant context are visible immediately.

- **Command Center** (`/dashboard`) — The main landing page after sign-in. Shows the health of the entire asset estate at a glance: total assets, assignment and utilisation rates, assets due for renewal, open repairs, missing items, upcoming licence renewals, treatment of disposals, and a live activity feed. Country, business-unit, and site breakdowns make it easy to see where equipment sits.

- **Asset Registry** (`/assets`) — The central catalogue of every hardware and software asset. Search, filter, and sort by status, category, country, business unit, site, or custodian. Create new records, open an asset's full profile, and generate a printable QR label for physical tagging. Every asset receives an automatic ID in the form `AMG-IT-YYYY-XXXX`. What you see is scoped to your role: IT leadership, Finance, and auditors see the whole estate, Site Leads see only their own site, and custodians see only the equipment they personally hold.

- **Asset Profile** (`/assets/[id]`) — The full record for one asset. Shows identity, manufacturer and model, serial number, assignment, site, condition, warranty and purchase dates, lifecycle history, custody history, repair history, and audit events. A record outside your role's scope is not reachable, and financial values only appear for authorised finance and IT leadership roles.

- **Procurement Intake** (`/intake`) — Tracks purchase orders from vendor and invoice through to stock receipt. Shows inbound quantities, expected delivery, and a receiving workflow that can create new asset records in bulk when goods arrive. Purchase-order values, currencies, and unit costs are only shown to and editable by Procurement & Finance and IT leadership; all other roles see the operational side without pricing.

- **Custody & Handover** (`/custody`) — Digital handovers between the IT team and employees. Supports assignments, transfers, and returns. A signature pad captures the custodian's signature on screen, and the signed handover is stored with a timestamp, actor, and audit entry.

- **Repairs & Loaners** (`/repairs`) — Manages faulty equipment and temporary replacements. Open a repair against an asset, record the fault and vendor, track status through diagnosis and repair, and issue a loaner so the employee stays productive. Returning the loaner closes the loop.

- **Software Licences** (`/licenses`) — A software asset management workspace. Tracks licence pools, seats used versus seats available, renewal dates, annual cost, and vendor. Renewal warnings appear at 90, 60, and 30 days, and seats can be reclaimed during offboarding.

- **Audits & Cycle Counts** (`/audits`) — Physical verification tools. Start a cycle count for a site, scan asset QR codes with a device camera, or enter tags manually. Scans are queued in the browser when the connection drops and sync when it returns. Variances are recorded for missing, misplaced, or unexpected assets.

- **Disposal** (`/disposal`) — Controlled retirement of equipment. A disposal request needs dual approval from IT and Finance before it can complete. Completed disposals produce a certificate and move the asset to the Retired / Disposed lifecycle state.

- **Reports** (`/reports`) — Board-ready reporting in three tabs:
  - **TCO portfolio** — total cost of ownership by category, site, business unit, and country.
  - **Depreciation & aging** — straight-line book value by category, hardware age profile, warranty exposure, and licence renewal exposure.
  - **Compliance** — a composite compliance score covering custody signatures, cycle counts, open variances, disposal controls, warranty coverage, and assignment rates.
  - Reports can be exported as CSV or printed as a clean evidence pack.

- **Audit Trail** (`/audit-log`) — An append-only record of every change. Each event shows the actor, UTC timestamp, source IP, entity, action, and a structured before/after comparison. Filters cover actor, entity, action, and free-text search. Records cannot be edited or deleted.

- **Onboarding & Offboarding** (`/onboarding`) — People operations in one place. New joiners have a checklist covering hardware, Microsoft 365 seat, device management enrolment, custody signature, and security briefing. Leavers go through exit gates: all devices must be returned and all licence seats reclaimed before clearance can be granted.

- **System Configuration** (`/settings`) — Administration for asset categories and depreciation lives, integration connectors (Entra, Intune, ITSM, ERP, and Microsoft 365), governance thresholds, the country → business unit → site hierarchy, and a full role-permission matrix.

### Shared Elements

- **Sidebar navigation** — Grouped by Overview, Inventory & Lifecycle, Governance, and Administration. Links are shown or hidden according to the signed-in role, and the current page is highlighted.
- **Top bar** — Global search and command palette, notification-style alerts, role switcher, current user, site, country, and tenant badge for Alpha Mead Group.
- **Role switcher** — Change between the six demo roles at any time without signing out. The interface and available actions update immediately, and server-side checks still enforce permissions.
- **Mobile layout** — The sidebar collapses into a menu, tables become card-style lists, and forms and scanning workflows remain usable on a phone.
- **Design system** — Premium dark theme using near-black surfaces, Alpha Mead corporate green, and a bright green accent. Clean sans-serif typography, generous spacing, and subtle motion.
- **Demo data** — Realistic Alpha Mead countries, business units, sites, staff, assets, purchase orders, custody records, repairs, licences, audits, disposals, onboarding tasks, connectors, and audit events are seeded automatically on first use.

## Roles At A Glance

- **IT Manager** — Full visibility, asset and custody administration, disposal approval, reporting, settings, and audit access.
- **Field Engineer** — Day-to-day asset handling across the estate, intake, repairs, custody handovers, and audit scanning.
- **Site / Facility Lead** — Scoped to their own site: asset visibility, custody actions, repairs, and physical verification for that location only.
- **Procurement & Finance** — Purchase orders, licence costs, financial reporting, and the Finance side of disposal approval.
- **Standard Employee (Custodian)** — Sees only the hardware they personally hold and their active software seats; can review their custody records and request repairs.
- **Compliance Auditor** — Read-only assurance access across assets, custody, audits, reports, and the audit trail, without pricing.
- **External / Contractor** — Can only track equipment assigned to them and submit repair requests. They do not see pricing, finance data, or the full estate.

## Sign-in Audiences

The sign-in page (`/`) presents three audience tabs:

- **IT & Operations** — IT leaders, engineers, site leads, finance, and auditors use this path. Work email + password → selects a concrete role to land in the full console scoped to that role’s permissions.
- **Employee** — Staff use this path. Work email or staff ID + password → lands in a self-service view showing only the devices assigned to them (custodian scope). From here they can sign custody handovers, request repairs, and view onboarding tasks.
- **External / Contractor** — Contractors and vendors use this path. Email + access code → limited self-scoped view showing only the equipment assigned to them. They may also enter a specific asset tag to see a sanitized status card (tag, name, category, status, site, custodian, warranty dates) without signing in. Pricing and financial fields are deliberately hidden.

All three paths enforce role permissions server-side; the interface merely hides options that the user cannot action. Demo mode uses a role switcher instead of real passwords — any password works — but audit logging, RBAC checks, and workflow guards still operate.

## Recent Changes

- **3 December 2026** — Hardened role-based access: row-level scoping for Site Leads and Custodians, role-appropriate module access, and pricing restricted to IT leadership and Finance (removed from auditors). All checks are enforced server-side.
- **3 December 2026** — Completed the full ITAMS prototype: six roles, digital custody signatures, QR cycle counts with offline queuing, repair and loaner tracking, software licence renewals, dual-approved disposal certificates, onboarding and offboarding gates, TCO and depreciation reporting, CSV exports, and an append-only audit trail.
- **3 December 2026** — Added the premium dark Alpha Mead theme, custom logo, responsive app shell, role-aware navigation, and seeded demo data for three countries and multiple sites.
- **3 December 2026** — Added this guide so non-technical users can understand every page and workflow.
- **3 December 2026** — Introduced three audience tabs on the sign-in page (IT & Operations / Employee / External / Contractor) plus a public asset tag lookup. Added the `external` role with self-scoped visibility and seeded a contractor user (`u_external`) with two assigned assets.

## Quick Guide

- **To explore the system** — Open the sign-in page and choose any role. Use the role switcher in the top bar to see how the interface changes.
- **To find an asset** — Go to Asset Registry and search by asset tag, name, serial number, custodian, or site. Open a row to see the full profile.
- **To hand over equipment** — Go to Custody & Handover, choose the asset and custodian, and capture the signature on screen.
- **To run a stock check** — Go to Audits, create a cycle count for a site, then scan QR labels with the camera or type tags manually.
- **To retire equipment** — Raise a disposal request. It needs both IT and Finance approval before a certificate is issued.
- **To review financial exposure** — Sign in as Procurement & Finance or IT Manager and open Reports.
- **To see who changed what** — Open Audit Trail. Every change is listed with actor, UTC time, IP address, and a before/after comparison.
- **To change the site name or branding** — Edit the Alpha Mead name and logo in `components/Logo.tsx` and the metadata in `app/layout.tsx`.
- **To change colours** — Update the colour values at the top of `app/globals.css`; the main tokens are background, surface, brand green, and accent green.
- **To change demo data** — Edit `lib/seed.ts`. The seed is idempotent, so existing records are not duplicated.
