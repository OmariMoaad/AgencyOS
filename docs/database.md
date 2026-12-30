# Database

PostgreSQL 17 on Supabase, 28 tables. The diagram is in the [README](../README.md#database-model).

| Area | Tables |
|---|---|
| Organization and access | `organizations`, `departments`, `profiles`, `roles`, `permissions`, `role_permissions` |
| Marketing | `advertising_accounts`, `campaigns`, `marketing_metrics` |
| Sales | `contacts`, `leads`, `deals`, `deal_stage_history`, `deal_activities` |
| Knowledge | `documents`, `document_chunks`, `conversations`, `messages` |
| Coaching | `sales_calls`, `call_analyses` |
| Intelligence | `business_rules`, `alerts`, `reports`, `tasks` |
| Platform | `integrations`, `synchronization_logs`, `notifications`, `audit_logs` |

## Access

Every table has Row Level Security. Policies use three functions in a `private` schema that the API does not expose:

- `private.org_id()`: the organization of the signed-in, active person.
- `private.has_permission(key)`: whether their role includes a permission.
- `private.can_see_deal(id)`: whether they may see all deals, own this one, or it has no owner.

| Data | Admin, manager | Sales | Marketing | Employee |
|---|---|---|---|---|
| Campaigns and metrics | read, edit | – | read, edit | – |
| Deals | all | own and unassigned | – | – |
| Leads | all | all | all | – |
| Calls and reviews | all | own | – | – |
| Documents | all, manage | unrestricted, or shared with the role | same | same |
| Conversations | own | own | own | own |
| Alerts, rules, reports, activity history | yes | – | – | – |
| People, settings | admin edits, manager reads | read | read | read |

System records (alerts, notifications, reports, sync logs, activity history) have no write policy for users. The server writes them with the secret key.

## Kept true by the database

- Stage changes write `deal_stage_history` and the deal's activity by trigger.
- A closed deal has a closing time, and a lost deal has a reason.
- The last active admin cannot be removed.
- One alert per rule and subject can be open at a time.
- A synced record is identified by its external ID, so repeating a sync updates it.

## Functions the app calls

| Function | Returns | Runs as |
|---|---|---|
| `marketing_performance` | Totals by campaign or day | owner, checks `marketing.read` first |
| `revenue_by_day` | Won revenue and new leads per day | owner, checks permission first |
| `stage_funnel` | Deals that reached each stage | the caller |
| `match_chunks` | Closest passages to a question | the caller, so document access applies |

The first two run as owner because a media buyer needs campaign revenue without being able to open deals. They return totals only.
