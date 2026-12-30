# AI architecture

All Claude calls go through `src/server/ai.ts`, which uses the official SDK, `claude-opus-5-6` by default, and turns refusals, cut-off answers and API errors into clear messages. The API may move a declined request to a recommended fallback model.

| Feature | Claude receives | Claude returns | Without a credential |
|---|---|---|---|
| Knowledge assistant | Question, recent messages, allowed passages | Cited answer | The matching passages, word for word |
| Call review | Transcript, playbook passages | JSON checked by a schema | Fixed keyword checks |
| Alert explanation | The finding and its numbers | Short text | Text from a template |
| Reports | Calculated metrics | Summary | Text from a template |
| Analyst | Question and six read-only functions | Answer | The function that fits the question |

Each stored result carries its mode: `claude`, `demo` or `sample` (written by hand for the demo). The interface always shows it.

## Retrieval

```mermaid
flowchart TD
  U["Upload"] --> X["Extract text<br/>pages or timestamps kept"]
  X --> C["Split at headings<br/>up to 1,200 characters, 150 overlap"]
  C --> E["Embed, one passage per call"]
  E --> V[("document_chunks<br/>vector(384) and word index")]
  Q["Question"] --> E2["Embed"] --> M["match_chunks<br/>runs as the user"]
  V --> M
  M --> T{"Close enough?"}
  T -->|no| N["Not in the knowledge base"]
  T -->|yes| A["Claude answers from the passages, with citations"]
```

**Why it does not invent procedures.** Two checks: weak matches never reach Claude, and Claude is told to give a fixed "not found" answer when the passages do not contain one.

**The threshold** was measured with 24 questions on the demo documents. For answerable questions the best passage scored 0.840 or higher, for the others 0.820 or lower. Demo mode uses 0.83. Claude gets 0.78, because it can still decline. This is a small sample: measure again with real documents.

**Permissions** are part of the search itself. A restricted passage is not found, so it cannot appear in an answer. Tests check this for every role.

## Call reviews

The schema requires nine categories, each with a score from 0 to 100, a reason and an optional quote. A quote that is not in the transcript is removed. The overall score is calculated by the application, not by Claude. Talk share, questions and longest turn are counted by code and shown under "Measured facts".

## Analyst

Claude chooses from six functions with validated inputs. They run as the signed-in user, only read, and return calculated tables. The same tables appear under the answer. There is no function that accepts SQL.

## Untrusted text

Documents, transcripts and customer names are data. Prompts mark them as such, and no AI feature can change records, so an instruction hidden in a transcript has nothing to act on.
