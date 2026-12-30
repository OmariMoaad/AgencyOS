# Architecture

```
src/domain         Pure business rules: metrics, attribution, pipeline, alert rules, chunking, call scoring
src/server         Session and permission check, services, Claude, embeddings
src/integrations   Adapter interface, demo providers, Slack
src/app/api        Thin HTTP routes: permission, input schema, one service call
src/app/(app)      Pages
src/components     Design system (kit.tsx, charts.tsx), views, shadcn/ui
supabase           Migrations, policies, embedding function
```

Dependencies point inwards. `domain` imports nothing from the layers around it.

## One request

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as API route
  participant S as Service
  participant P as PostgreSQL
  B->>R: PATCH /api/deals/:id
  R->>P: who is this, which role, which permissions
  R->>R: check permission, validate input with Zod
  R->>S: updateDeal(context, id, patch)
  S->>P: update as this user, RLS decides
  P->>P: triggers write stage history and activity log
  P-->>B: result, or one error format
```

`api()` in `src/server/http.ts` wraps every route except the nightly job, which has its own secret check. The browser takes its types from the route: `useApi<typeof GET>("/api/deals")`.

## Decisions and trade-offs

| Decision | Why | Cost |
|---|---|---|
| Permissions in PostgreSQL, repeated in routes | A mistake in one route cannot leak data | Policies must be written and tested |
| API routes and TanStack Query, not server components | Filters, drag and drop and live refresh are the core of the product | One more request before the first data appears |
| Totals calculated in SQL functions | Thousands of metric rows never leave the database | Some logic lives in SQL |
| Rules find problems, Claude explains them | Every number can be checked and the module works without AI | The rules see only what they were written to see |
| Embeddings in an Edge Function | No second AI vendor, and text stays in Supabase | A small English model with a tight CPU budget, one passage per call |
| Demo and live behind one interface | A real provider changes one file | The demo cannot reveal a provider's odd behaviour |

## Errors and logs

Services throw `AppError` for expected problems. `errorResponse()` turns every error into `{ "error": "…" }` with a fitting status. Unexpected ones are logged as one JSON line and shown to the user as a general message.

## Nightly job

`/api/cron/daily` syncs every integration that is on, checks the rules, sends Slack its digest and writes the reports (the weekly one on Mondays). One failing provider does not stop the others. Rules and syncs are safe to repeat: alerts and records have unique keys.
