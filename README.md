# AidTrace

A student sees a college bill for **$2,679.06** but cannot tell why the award letter and statement do not match. AidTrace explains the gap: what was posted, what is still expected, what needs review, and what to ask the billing office.

[Open the live demo](https://tariksouabny.github.io/aid-bill-decoder/)  ·  [Threat model](SECURITY.md)

## 30-second demo

1. Open the fictional Fall 2026 example.
2. The statement shows $11,400.00 in tuition and $8,720.94 in posted credits.
3. Review the unmatched $1,200.00 Access Grant credit. Its fall allocation is $1,500.00, not $3,000.00 annually.
4. Confirm the match. The app shows $300.00 still expected and a conditional balance of $2,379.06.
5. Optionally set a bill due date, explain the reconciliation, or draft a question for the billing office.

The synthetic demo is dated September 15. It also includes a $2,750.00 loan installment with a $29.06 fee, estimated as a $2,720.94 bill credit. Work-study is shown separately because it is wages, not a bill credit.

![Desktop overview of AidTrace](docs/screenshots/overview-desktop.png)

## Try it with PDFs or your own records

Open **Import PDFs → Try sample PDFs**. The app reads the bundled [award letter](public/samples/award-letter.pdf) and [billing statement](public/samples/billing-statement.pdf), then asks you to review each extracted row before records change.

You can instead choose **Enter my information** or import CSV templates:

- [Awards CSV](public/samples/awards.csv)
- [Statement CSV](public/samples/statement.csv)

PDF.js handles selectable-text PDFs only. It does not perform OCR. Uploaded PDFs are limited to 12 MB and 30 pages each. CSV files are limited to 2 MB and 10,000 rows. No raw documents or user accounts are sent to a server.

![Mobile award cards](docs/screenshots/awards-mobile.png)

## What it shows

- A statement balance calculated from posted charges and credits.
- Aid expected this term, aid already posted, and aid still outstanding.
- Conditional balances that appear only after matches and allocations are resolved.
- Owed today, aid expected but not posted, estimated balance if aid posts, and optional due-date countdown.
- A patterned text label for unmatched credits so the chart does not rely on color alone.

It is not an official bill or financial aid determination. Confirm reversals, due dates, late-fee policies, holds, and disbursement timing with the billing office.

## Privacy

AidTrace processes records in the browser. It has no backend, account, analytics, automatic email, or university connection.

By default, records and drafts remain in memory. **Save on this device** explicitly writes a workspace to browser `localStorage`. Saved workspaces are **unencrypted** and may be readable by anyone using that browser profile. Exported JSON is a plain financial document. Use **Browser only → Clear personal records** to reset personal state and remove saved workspaces.

The production CSP is a meta-tag policy because GitHub Pages cannot set response headers. The threat model and limits are documented in [SECURITY.md](SECURITY.md).

## Run locally

Use Node.js 22.12+ and npm:

```sh
npm ci
npm run dev
```

Run the local verification suite:

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm audit
npm audit --omit=dev
```

GitHub Pages deploys static output from `main`. No environment variables or server functions are required.

## Import formats

| File | Required columns | Optional columns |
| --- | --- | --- |
| Awards | `installment_id`, `award_id`, `award_name`, `total_award_amount`, `term`, `expected_amount`, `expected_date` | `aid_type`, `fee_percent` |
| Statement | `transaction_id`, `term`, `posting_date`, `description`, `type`, `amount`, `award_id` | — |

Use ISO dates and positive dollar amounts with at most two decimal places. Quote fields containing commas. Award types are `grant`, `scholarship`, `loan`, `work-study`, and `other`. Loan fee percentages accept up to three decimal places from 0 to 100.

## How it works

- [Financial model](src/engine/): integer-cent arithmetic, matching, fee estimates, statuses, projections, and question drafts.
- [Data](src/data/): scenarios, CSV validation, workspace decoding, and PDF extraction.
- [Dashboard](src/App.tsx) and [components](src/components/): React views, chart, menus, dialogs, and tours.
- [Tests](tests/): financial invariants, imports, security inputs, and UI workflows.
- [Estimate methodology](docs/how-estimates-work.md): matching, reversals, allocations, and projection limits.
- [Demo video script](docs/demo-video-script.md): a sub-two-minute walkthrough centered on the $2,679.06 bill.

## Limits

AidTrace supports selectable-text PDFs, not scans or password-protected documents. It does not OCR, retrieve records from a school, establish whether aid will post, or determine late-fee or hold policy. Matching suggestions are ranking rules and must be reviewed. Unknown allocations and unresolved entries intentionally prevent a numerical projection.

## AI assistance

Early brainstorming used ChatGPT and Claude. Software implementation and test work used Codex and GitHub Copilot. Automated output was reviewed and corrected by the project author; it has not been represented as independently generated domain or legal advice.
