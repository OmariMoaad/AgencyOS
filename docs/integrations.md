# Integrations

```mermaid
flowchart LR
  P["Provider<br/>demo or live adapter"] --> B["NormalizedBatch<br/>one shape for all"]
  B --> S["persist()<br/>upsert by external ID"]
  S --> D[("Internal tables")]
  D --> A["Dashboards, rules, assistant"]
```

An adapter has one method, `pull()`, and returns a `NormalizedBatch`: campaigns, metrics, leads, tasks, documents or calls. Nothing after that point knows which provider the data came from.

## Status

| Status | Meaning |
|---|---|
| **Demo** | The demo adapter is in use. The data is simulated. |
| **Connected** | The last live call to the provider succeeded. |
| **Disconnected** | Someone turned it off, or the last live call failed. After a failure the next sync tries again. |

A credential alone never shows Connected.

## Add a real provider

1. Write an adapter in `src/integrations/<provider>.ts` that returns a `NormalizedBatch`. `slack.ts` is a complete example.
2. In `registry.ts`, give the provider `live: () => (process.env.X ? adapter(process.env.X) : null)`.
3. Add the variable to `.env.example`.
4. Test against a local stand-in, as in `tests/integration/workflows.test.ts`.

Use the platform's own ID as the external ID, and return the last few days again on each sync, because ad platforms correct recent numbers.

This version keeps credentials in environment variables, which suits one agency. Several agencies in one installation need encrypted tokens per organization.

## What each provider needs

Check the current official documentation before building, since access rules change.

| Provider | Needed | Documentation |
|---|---|---|
| Slack (built) | Incoming webhook URL in `SLACK_WEBHOOK_URL` | https://docs.slack.dev |
| Meta Ads | Meta app with Marketing API access, `ads_read`, ad account ID | https://developers.facebook.com/docs/marketing-apis |
| Google Ads | Developer token, OAuth client, refresh token, customer ID | https://developers.google.com/google-ads/api |
| TikTok Ads | TikTok for Business app, access token, advertiser ID | https://business-api.tiktok.com/portal/docs |
| Systeme.io | Public API key | https://developer.systeme.io |
| ClickUp | Personal token or OAuth app, list IDs | https://developer.clickup.com |
| Google Sheets, Google Docs | Service account with the API on, files shared with it | https://developers.google.com/workspace |
| External CRM | API key or OAuth app of the chosen CRM | depends on the CRM |
| Call transcription | Provider account and key, and consent to record | depends on the provider |

## Attribution

| Label | Evidence | Confidence |
|---|---|---|
| Measured | `utm_campaign` on the landing page matches a campaign | 100% |
| Modeled | A click ID, a UTM source or the lead's own answer names the platform only. The campaign is the one with the most clicks that week. | That campaign's share of the clicks, halved for the lead's own answer |
| Unattributed | Nothing usable | Counted in no campaign |

Every lead keeps its reason in words. The marketing page can show measured results only. Conversions claimed by the platforms are displayed but not used.
