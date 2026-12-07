# Alpha Mead ITAMS

IT asset management system for Alpha Mead Group, built on the Ship Studio Next.js starter.

The app opens on the sign-in page. Sign in with a work email and password, or click a demo account to fill the form. The console is currently limited to **IT leadership** accounts (IT Manager and Head of IT). After signing in, open **How to use ITAMS** in the sidebar (under Help) for module tutorials.

## The Starter Template

Build marketing sites with Claude Code. No coding required.

## What is this?

A Next.js template designed specifically for building marketing websites with Claude Code inside Ship Studio. Just describe what you want to build, and Claude handles all the code.

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the development server**
   ```bash
   npm run dev
   ```

3. **Open Claude Code and start building**

   Just describe what you want:
   - "Create a landing page for my coffee shop"
   - "I need a portfolio site with a contact form"
   - "Build a pricing page with three tiers"

## Available Commands

| Command | Description |
|---------|-------------|
| `/onboarding` | Set up a new project. Claude asks about your business and creates a personalized build plan. |
| `/page-remake` | Rebuild from an example. Share a URL you like, and Claude creates something similar. |
| `/sanity-cms` | Add editable content. When you want to update text yourself without touching code. |

## How It Works

1. **Start a conversation** - Just type what you want to build
2. **Claude builds it** - All the code is handled for you
3. **Refine together** - Ask for changes until it's perfect

## Project Structure

```
app/
├── layout.tsx       # Page wrapper (fonts, metadata)
├── page.tsx         # Homepage
├── globals.css      # Global styles
└── [folders]/       # Other pages (about/, contact/, etc.)
components/          # Reusable pieces
public/              # Images and files
```

## Design Philosophy

This starter follows **Human-First Design Principles**:

- **Intentional** - Every design choice has a reason
- **Distinctive** - Not a copy of common patterns
- **Memorable** - Something visitors remember
- **Human** - Warm and approachable

## Documentation

- **CLAUDE.md** - Instructions for Claude Code (how to build your site)
- **SITE.md** - Your project documentation (created during onboarding)

## Tech Stack

- [Next.js 14+](https://nextjs.org/) - React framework
- [Tailwind CSS](https://tailwindcss.com/) - Styling
- [Google Fonts](https://fonts.google.com/) - Typography

## Deploy

Live site: **https://alpha-mead-itams.vercel.app**

Deploy to Vercel with one click:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

Or deploy from the terminal:
```bash
npx vercel deploy --prod
```

Or build and run locally:
```bash
npm run build
npm start
```

### How the database works on Vercel

Vercel mounts deployments read-only, so SQLite cannot be written in place. `lib/db.ts` copies the bundled, pre-seeded `prisma/dev.db` into `/tmp` on first request and points Prisma at that copy. Sign-in, navigation, and writes all work, but changes reset whenever the serverless instance is recycled. For production data, swap the SQLite datasource for a hosted Postgres database and set `DATABASE_URL`.

`next.config.ts` bundles `prisma/dev.db` into the deployment via `outputFileTracingIncludes`, and `prisma/schema.prisma` generates both the native and `rhel-openssl-3.0.x` query engines.

### Demo accounts

ITAMS currently accepts **IT leadership** sign-ins only (IT Manager and Head of IT). Both accounts below use the password `demo1234`:

| Account | Email | Role |
| --- | --- | --- |
| Demo Account | `demo@alphamead.com` | IT Manager |
| Chidi Okonkwo | `chidi.okonkwo@alphamead.com` | Head of IT |

Other seeded users (Field Engineer, Site Lead, Procurement & Finance, Compliance Auditor, Employee, External Contractor, Intern, Graduate Trainee) stay in the database as asset custodians for assignment dropdowns, but cannot sign in. The public asset tracker at `/track?tag=...` needs no sign-in.

### Asset registry CSV import

Asset Registry → **Import CSV** accepts a drag-and-drop file or pasted rows. Download the template, then preview every row before importing. Name, Category and Site are required; category, site and custodian are matched by name or email. Asset tags are generated automatically (`AMG-IT-YYYY-XXXX`), and each imported asset writes an audit entry.

### Viewing the backend

Open **`/api-docs`** on the main site — or the separate backend site: **https://api-alpha-itams.vercel.app** is the backend sign-in entry point, and **https://api-alpha-itams.vercel.app/api-docs** is the backend page; both forward into the main app (root straight to sign-in with return path, `/api-docs` into the gated showcase). Either way you land on the sign-in page first if you are not signed in, and are returned to the showcase after signing in as an IT Manager. The page shows HTTP endpoints with curl examples, the server-action catalogue with required permissions, database tables and fields with live row counts, and the roles × permissions matrix. It is also where backend editing happens: the **Users** section creates/edits accounts (grouped role dropdown — Head of IT, IT Manager, Intern, Graduate Trainee, and the other roles), resets passwords, and activates/deactivates users; the **Assets checker** flags likely typos (duplicate/missing serials, malformed MAC/IMEI, inverted dates, status/custodian mismatches) and lets you correct asset information. Both write to the same database as the main web (changes appear in the Registry, profiles, dashboard, reports and `/track` immediately) and every edit is audit-logged. Programmatic access: `GET /api/health` (status; counts for IT Manager sessions only) and `GET /api/openapi.json` (OpenAPI 3.1 spec generated from `lib/api-catalogue.ts`). For raw local database browsing, run `npx prisma studio` and open http://localhost:5555 — note this only sees the local `prisma/dev.db`, not the ephemeral Vercel copy.

---

Built for use with [Claude Code](https://claude.com/claude-code)
