# AidTrace

[Open the live demo](https://tariksouabny.github.io/aid-bill-decoder/)

AidTrace compares a college award letter with statement activity so you can see what the bill says, what aid is still expected, and what to ask next. It is a browser-only tool: no account, backend or connection to a university.

## Start with the full award letter

The synthetic Fall 2026 example is dated September 15. It shows $11,400 in tuition and $8,720.94 in posted credits, leaving **$2,679.06 owed**. A $1,200 Access Grant credit is not matched yet. Review the suggested match to see that the fall grant allocation is $1,500, not the $3,000 annual amount. If confirmed, $300 remains expected and the estimated bill balance becomes **$2,379.06**.

The example also includes a $2,750 loan installment with a $29.06 fee, for an estimated $2,720.94 bill credit. Work-study is shown separately because it is paid as wages and is not expected on the bill. Other synthetic examples cover partial and full posting, reversals, ambiguous names, upcoming aid, and split credits.

## Try the PDF workflow

Open **Import PDFs → Try sample PDFs**. The browser reads the actual [award letter](public/samples/award-letter.pdf) and [billing statement](public/samples/billing-statement.pdf). Expand a candidate to compare its fields with the source text and page number. Correct amounts, classifications or allocations, exclude duplicates, or add a missing row. Nothing replaces the active bill until you confirm.

You can supply either document or both. Text-based PDFs are limited to 12 MB and 30 pages each. PDF.js reconstructs rows from text positions; it does not perform OCR or guarantee recognition of a school's layout. No raw PDFs are saved. Unknown directions, dates and term allocations require review. Regenerate the fictional samples with `node scripts/sample-documents.mjs`.

**Take a tour** walks through the current workspace without replacing its records. **Workspaces** lets you explicitly save a named copy on this device, rename or delete it, or export and restore a versioned JSON file.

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

## Use your own bill

Choose **Enter my information**, set your term and date, then enter charges, awards and posted transactions. A combined tuition-and-fees charge is fine. Enter a term allocation only when you know it; the equal split requires an explicit selection. For loans, use either the fee amount or a known net disbursement. Mark personal or family payments as payments rather than aid. Review the records and choose **Analyze my bill**. Closing the wizard leaves the active records unchanged.

**Explain my bill** traces the annual package to the selected term and the bill to posted transactions. **Export report** opens a preview; use **Print / Save as PDF** to keep a local copy. Review unusual assignments before confirming them. If an award is overfunded, its excess does not reduce another award's outstanding aid.

## Import your records

Download [awards.csv](public/samples/awards.csv) and [statement.csv](public/samples/statement.csv) as templates. Choose **Import data → Preview import** to validate both files before replacing the current records. Choose the term and as-of date in the preview. The date initially uses the latest statement posting. Imports run only in this browser.

| File | Required columns | Optional columns |
| --- | --- | --- |
| Awards | installment_id, award_id, award_name, total_award_amount, term, expected_amount, expected_date | aid_type, fee_percent |
| Statement | transaction_id, term, posting_date, description, type, amount, award_id | — |

Award types are `grant`, `scholarship`, `loan`, `other`, and `work-study`. Older award files without `aid_type` continue to import as grants. Loan `fee_percent` accepts up to three decimal places from 0 to 100 and applies only to loans. The estimated fee is rounded down to the cent; a loan's estimated bill credit is its installment less that fee. Work-study is excluded from expected bill credits, remaining aid, projections, and questions.

Use ISO dates and positive dollar amounts with at most two decimal places. Quote fields containing commas. Statement `type` is `charge` or `credit`; the statement award ID and expected date may be blank. Repeat consistent award details for each installment. If only an annual award is known, leave its installment fields blank rather than inventing a split.

## How it works

- [Financial model](src/engine/): safe integer-cent arithmetic, matching, fee estimates, posted status, projections, and question drafts.
- [Data](src/data/): synthetic examples and CSV validation.
- [Dashboard](src/App.tsx) and [components](src/components/): React views, balance chart, and native dialogs.
- [Tests](tests/): financial invariants, imports, and user workflows.
- See [how estimates work](docs/how-estimates-work.md) for matching rules, reversals, and projection limits.

## Privacy and limits

By default records and drafts stay in browser memory. Only **Save on this device** writes a workspace to browser local storage. A saved workspace may be readable by anyone using that browser profile. Exported JSON is a plain financial document; keep it private. There is no account, backend, automatic email, or connection to a university. Imports support CSV and selectable-text PDFs, not scans or password-protected documents. Name suggestions are not policy guidance and must be confirmed by the user. An unresolved entry or award conflict withholds the overall projection until reviewed. Use **Browser only → Clear personal records** to return to synthetic data. Use **Workspaces → Clear all local records** to remove saved copies too. Printed or downloaded files are independent. There is no configured account provider and no cloud synchronization.

This tool is for informational purposes only. It is not an official university bill or financial aid determination. All included records are synthetic.

ChatGPT and Claude assisted with early brainstorming and product planning. Codex and GitHub Copilot assisted with software implementation.
