# AgencyOS

An internal operating system for a digital marketing agency: campaign performance, sales pipeline, company knowledge, call coaching and business alerts in one application.

[![AgencyOS demo, sped up. Click for the full video](docs/video/agencyos-demo.gif)](https://cdn.jsdelivr.net/gh/OmariMoaad/AgencyOS@main/docs/video/agencyos-demo.mp4)

[Watch the full 87-second video](https://cdn.jsdelivr.net/gh/OmariMoaad/AgencyOS@main/docs/video/agencyos-demo.mp4) · [Architecture](docs/architecture.md) · [Database](docs/database.md) · [Integrations](docs/integrations.md) · [AI](docs/ai-architecture.md)

> **What is real and what is simulated.** The application, database, permissions, calculations, document search and alert rules are real. The data is fictional ("Brindlewick Digital" does not exist). Nine of the ten integrations are simulated. Slack has a real adapter that works once a webhook is set. AI features call Claude when a credential is set, and otherwise run in demo mode, which is labelled on every answer.

## The business problem

An agency's facts live in separate tools. Ad platforms each claim the same sale. Procedures sit in documents nobody finds. Managers learn that a campaign overspent, or that a deal went quiet, when it is too late.

## Objectives

- Put spend, leads, deals and revenue in one data model, linked from click to signed deal.
- Say how certain each link is, instead of implying perfect attribution.
- Answer procedure questions only from approved documents, with the source.
- Find problems with fixed, checkable rules. Let AI explain them, never invent them.
- Give each role only the data it needs, enforced by the database.

## Features

| Module | What it does |
|---|---|
| **Overview** | Revenue against target, leads, spend, open alerts, follow-ups, client work. Changes with the role. |
| **Marketing** | 14 metrics across Meta, Google, TikTok and email. Date and platform filters, daily trends, campaign and platform comparison, campaign pages, evidence for every lead. |
| **Sales Pipeline** | Kanban board with drag and drop, deal pages, notes, reminders, forecast, loss reasons, conversion by stage, results by closer. |
| **AI Knowledge** | PDF, TXT, Markdown and video transcripts. Cited answers, conversation history, restricted documents. |
| **Call Coaching** | Nine scored categories, objections, next steps and feedback, compared with the sales playbook. Counted facts are shown apart from judgements. |
| **Business Intelligence** | Eight configurable rules, alert history, notifications, daily and weekly reports, an analyst chat that shows its numbers. |
| **Integrations** | Ten providers behind one adapter interface, with sync history and an honest status. |
| **Team & Access, Settings** | Five roles, invitations, departments, targets, activity history. |

![Overview](docs/screenshots/overview.png)

| | |
|---|---|
| ![Marketing](docs/screenshots/marketing.png) | ![Lead attribution](docs/screenshots/attribution.png) |
| ![Pipeline](docs/screenshots/pipeline.png) | ![Sales performance](docs/screenshots/sales-performance.png) |
| ![Knowledge assistant](docs/screenshots/knowledge.png) | ![Call report](docs/screenshots/call-report.png) |
| ![Alerts](docs/screenshots/alerts.png) | ![AI analyst](docs/screenshots/analyst.png) |
| ![Integrations](docs/screenshots/integrations.png) | ![Team and access](docs/screenshots/team.png) |

<img src="docs/screenshots/mobile.png" width="240" alt="Overview on a phone">

## Architecture

```mermaid
flowchart LR
  UI["Browser<br/>React, TanStack Query"] -->|typed JSON| API["Next.js API routes<br/>session, permission, Zod"]
  CRON["Vercel Cron<br/>nightly"] -->|bearer secret| API
  API --> SVC["Services"]
  SVC --> DOM["Domain rules<br/>pure functions"]
  SVC --> INT["Integration adapters"]
  SVC -->|"as the signed-in user"| DB[("Supabase PostgreSQL<br/>RLS, pgvector")]
  SVC --> FILES["Supabase Storage"]
  SVC --> EMB["Edge Function<br/>gte-small embeddings"]
  SVC -->|when a credential is set| CLAUDE["Claude API"]
  INT -.->|demo or live| EXT["Ad platforms, CRM, Slack"]
```

Business logic lives in `src/domain` as pure functions with no database or framework imports, so it is quick to test. Details and trade-offs: [docs/architecture.md](docs/architecture.md).

## Technology

Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, shadcn/ui, Lucide, TanStack Query, React Hook Form, Zod, Recharts, Supabase (PostgreSQL, Auth, Storage, Edge Functions, RLS, pgvector), the official Anthropic TypeScript SDK, Vitest, Playwright, Vercel.

## Database model

```mermaid
erDiagram
  organizations ||--o{ departments : has
  organizations ||--o{ profiles : employs
  roles ||--o{ profiles : defines
  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : in
  organizations ||--o{ advertising_accounts : owns
  advertising_accounts ||--o{ campaigns : runs
  campaigns ||--o{ marketing_metrics : "daily numbers"
  campaigns |o--o{ leads : "measured or modeled"
  contacts ||--o{ leads : becomes
  contacts ||--o{ deals : buys
  leads |o--o{ deals : opens
  profiles |o--o{ deals : closes
  deals ||--o{ deal_activities : logs
  deals ||--o{ deal_stage_history : moves
  documents ||--o{ document_chunks : "split into"
  conversations ||--o{ messages : contains
  sales_calls ||--o{ call_analyses : "reviewed in"
  business_rules |o--o{ alerts : raises
  integrations ||--o{ synchronization_logs : records
```

Every table, constraint and policy: [docs/database.md](docs/database.md).

## AI and retrieval

1. A document is checked, stored, and its text extracted.
2. The text is split at headings into passages of up to 1,200 characters. PDFs keep page numbers and transcripts keep timestamps.
3. A Supabase Edge Function turns each passage into a 384-number vector (gte-small). No outside embedding service is involved.
4. A question is matched by meaning and by words. The search runs **as the user**, so a passage they may not read is never found.
5. If nothing is close enough, the assistant says the answer is not in the knowledge base. Claude is not called.
6. Otherwise Claude answers from the passages alone and cites them.

Call reviews are validated against a schema before they are saved. The analyst can only use six read-only functions, never SQL. More: [docs/ai-architecture.md](docs/ai-architecture.md).

## Integrations

| Provider | State in this repository |
|---|---|
| Slack | **Real adapter** (incoming webhook), tested against a local stand-in, not a real workspace. Demo until `SLACK_WEBHOOK_URL` is set. |
| Meta Ads, Google Ads, TikTok Ads | Simulated |
| Systeme.io, external CRM | Simulated |
| ClickUp, Google Sheets, Google Docs | Simulated |
| Call transcription | Simulated. Delivers finished transcripts. Audio is never transcribed. |

"Connected" is written in one place only: after a live call to the provider succeeds. How to add a real provider: [docs/integrations.md](docs/integrations.md).

## Security

- Row Level Security on every table. The app queries with the user's own session, so a bug in a route cannot widen access.
- Each API route also checks the session, the permission and the input.
- The secret key is used only on the server, for system records such as alerts and syncs, after a permission check.
- Uploads are limited to 10 MB and checked by type. Files are private and served through a permission check.
- An activity history is written by database triggers and cannot be edited through the app.
- Public sign-up is off. People join by invitation.

## Installation

You need Node.js 22 or newer and Docker (for the local Supabase stack).

```bash
npm install
npx supabase start
cp .env.example .env.local     # then fill in the values, see below
npm run db:seed
npm run dev                    # http://localhost:3000
```

### Environment variables

| Variable | Needed | Meaning |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Publishable key, safe in the browser |
| `SUPABASE_SECRET_KEY` | yes | Secret key, server only |
| `NEXT_PUBLIC_DEMO_LOGIN` | no | `true` shows the demo accounts on the login page |
| `ANTHROPIC_API_KEY` | no | Turns on Claude |
| `ANTHROPIC_MODEL` | no | Defaults to `claude-opus-5-6` |
| `AI_MODE` | no | `live` when the SDK finds its credential another way, `demo` to force demo mode |
| `CRON_SECRET` | for the nightly job | Long random string |
| `SLACK_WEBHOOK_URL` | no | Turns on real Slack messages |

`npx supabase status -o env` prints the local Supabase values.

To use Claude on your own machine:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

With `ant auth login`, also set `AI_MODE=live`. Claude Opus 5.6 requires 30-day data retention.

### Supabase setup

Locally, `npx supabase start` creates everything. For a hosted project:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
npx supabase functions deploy embed
```

Then, in the project's Auth settings, turn off public sign-up and set the site URL.

### Migrations

The schema is in `supabase/migrations`, in order: core and access, marketing and sales, AI and operations, grants. To change it, add a file with `npx supabase migration new <name>`, apply it with `npx supabase migration up`, then run `npm run db:types`. `npx supabase db reset` rebuilds the **local** database and erases its data.

## Demo

`npm run db:seed` builds the fictional agency: 14 campaigns, about 2,200 leads, 500 deals, four closers, nine procedures plus one from a simulated sync, sample calls and live alerts. Dates are relative to today. Running it again resets the demo.

Click a person on the login page, or sign in with any address below. The shared demo password is in [`src/lib/demo.ts`](src/lib/demo.ts).

| Person | Role | Sees |
|---|---|---|
| nadia@brindlewick.example | Admin | Everything |
| tomas@brindlewick.example | Manager | Everything except changing people and settings |
| priya@brindlewick.example | Sales | Own and unassigned deals, own calls |
| elif@brindlewick.example | Marketing | Campaigns, leads, integration status |
| ruby@brindlewick.example | Employee | Knowledge assistant and the team list |

A good five-minute tour: Overview → Marketing, "How sure are we?" → Pipeline, drag a deal → ask the assistant a procedure, then something it cannot know → open the call with Daniel → Alerts → sign in as Ruby and see what is gone.

## Tests

```bash
npm run typecheck && npm run lint
npm test                    # calculations, attribution, rules, chunking, AI output
npm run test:integration    # permissions and workflows on the local database
npm run db:seed && npm run test:e2e   # real browser, app running (npx playwright install chromium first)
```

## Deployment

1. Set up a hosted Supabase project as above.
2. Import the repository in Vercel and add the environment variables. Leave `NEXT_PUBLIC_DEMO_LOGIN` unset for real use.
3. Deploy. `vercel.json` schedules the nightly job at 05:00 UTC. Vercel sends `CRON_SECRET` with it.

The seed creates accounts with a public password, so it refuses to touch a hosted project unless `ALLOW_REMOTE_SEED=true` is set. Use that only for a throwaway demo.

## Current limitations

- **Not deployed or tested on hosted Supabase or Vercel.** It was built and tested locally.
- **Claude has not been called for real.** The request code is tested against a stand-in server. Answer quality with a live key still needs a check.
- Nine integrations have no real connection yet.
- A new organization has no sign-up screen. The first organization and admin come from the seed or from SQL.
- Invitations are links to pass on by hand. No email is sent.
- Days are counted in UTC. Amounts are in US dollars.
- A document can hold up to 150 passages, because indexing runs inside the request.
- The sales page reads up to 1,000 open and 1,000 closed deals per period.
- There is no rate limit on AI requests.
- The search threshold was measured on the ten demo documents. Measure it again with real ones.
- Supabase says it may retire the built-in embedding model. Changing it means replacing one function and indexing the documents again.

## Future improvements

Real OAuth connections for the ad platforms, starting with the one the agency spends most on. A queue for long documents and syncs. Email invitations. Reporting in the agency's own time zone and currency. Multi-touch attribution. An evaluation set for answer quality.

## License

[MIT](LICENSE)
