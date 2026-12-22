# AidTrace

[Open the live demo](https://tariksouabny.github.io/aid-bill-decoder/)

AidTrace compares a college award letter with statement activity so you can see what the bill says, what aid is still expected, and what to ask next. It is a browser-only tool: no account, backend, chatbot, or PDF parsing.

## Start with the full award letter

The synthetic Fall 2026 example is dated September 15. It shows $11,400 in tuition and $8,720.94 in posted credits, leaving **$2,679.06 owed**. A $1,200 Access Grant credit is not matched yet. Review the suggested match to see that the fall grant allocation is $1,500, not the $3,000 annual amount. If confirmed, $300 remains expected and the estimated bill balance becomes **$2,379.06**.

The example also includes a $2,750 loan installment with a $29.06 fee, for an estimated $2,720.94 bill credit. Work-study is shown separately because it is paid as wages and is not expected on the bill. Other synthetic examples cover partial and full posting, reversals, ambiguous names, upcoming aid, and split credits.

## Run locally

Use Node.js 22.12+ and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Run the checks before submitting a change:

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

Every push to `main` runs the tests and deploys the static site to [GitHub Pages](https://tariksouabny.github.io/aid-bill-decoder/). No environment variables or server functions are required.

## Import your records

Download [awards.csv](public/samples/awards.csv) and [statement.csv](public/samples/statement.csv) as templates. Choose **Import data → Preview import** to validate both files before replacing the current records. Imports run only in this browser.

| File | Required columns | Optional columns |
| --- | --- | --- |
| Awards | installment_id, award_id, award_name, total_award_amount, term, expected_amount, expected_date | aid_type, fee_percent |
| Statement | transaction_id, term, posting_date, description, type, amount, award_id | — |

Award types are `grant`, `loan`, and `work-study`. Older award files without `aid_type` continue to import as grants. Loan `fee_percent` accepts up to three decimal places from 0 to 100 and applies only to loans. The estimated fee is rounded down to the cent; a loan's estimated bill credit is its installment less that fee. Work-study is excluded from expected bill credits, remaining aid, projections, and questions.

Use ISO dates and positive dollar amounts with at most two decimal places. Quote fields containing commas. Statement `type` is `charge` or `credit`; the statement award ID and expected date may be blank. Repeat consistent award details for each installment. If only an annual award is known, leave its installment fields blank rather than inventing a split.

## How it works

- [Financial model](src/engine/): safe integer-cent arithmetic, matching, fee estimates, posted status, projections, and question drafts.
- [Data](src/data/): synthetic examples and CSV validation.
- [Dashboard](src/App.tsx) and [components](src/components/): React views, balance chart, and native dialogs.
- [Tests](tests/): financial invariants, imports, and user workflows.
- See [how estimates work](docs/how-estimates-work.md) for matching rules, reversals, and projection limits.

## Privacy and limits

Records and drafts stay in browser memory; refreshing loses changes. There is no account, backend, automatic email, or connection to a university. Imports support CSV only, not PDF or OCR. Name suggestions are not policy guidance and must be confirmed by the user. Awards under review are not included in the estimated balance.

This tool is for informational purposes only. It is not an official university bill or financial aid determination. All included records are synthetic.

ChatGPT and Claude assisted with early brainstorming and product planning. Codex and GitHub Copilot assisted with software implementation.
