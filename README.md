# Aid Bill Decoder

[Open the live dashboard](https://tariksouabny.github.io/aid-bill-decoder/)

A browser-only workspace for comparing a college financial aid award schedule with a student bill. An annual grant is not necessarily a semester credit, and a bill can already reflect a credit even when its award is unknown. The dashboard separates what has actually posted from what might still post.

## Try the synthetic case

Open the partial disbursement scenario for Fall 2026, as of September 15. Tuition is $8,400. Two credits totaling $6,000 leave a **recorded balance of $2,400**, even before matching. Choose **Review match**, compare the two award names, then confirm the $1,200 credit against Access Grant. Its $3,000 annual award includes only $1,500 for fall. That leaves $300 expected and a **conditional balance of $2,100** if it posts.

Select a balance or award to inspect its source records. Edit the credit, reverse a decision, draft an inquiry, or switch among partial, fully posted, reversed, ambiguous, upcoming and split disbursements. Reset restores the selected dataset.

## Run locally

Use Node.js 22.12+ and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To check a change:

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

Every push to `main` runs the tests and deploys the static site to [GitHub Pages](https://tariksouabny.github.io/aid-bill-decoder/). No environment variables or server functions are required. To host elsewhere, deploy the generated `dist` directory at the root of a site.

## Bring your own records

Download [awards.csv](public/samples/awards.csv) and [statement.csv](public/samples/statement.csv) as templates. **Import data → Preview import** validates both files before confirmation replaces the current records.

| File | Required header, in sample order |
| --- | --- |
| Awards | installment_id, award_id, award_name, total_award_amount, term, expected_amount, expected_date |
| Statement | transaction_id, term, posting_date, description, type, amount, award_id |

Use ISO dates and dollar amounts with at most two decimal places. Quote fields containing commas. Statement amounts are positive; type is `charge` or `credit`. The statement award ID and expected date may be blank. Repeat consistent award details for each distinct installment. If only the annual award is known, leave all installment fields blank rather than inventing a split.

## Implementation

- [Financial engine](src/engine/): pure strict TypeScript functions for integer-cent arithmetic, matching, status, projections and inquiry text. See the [reconciliation methodology](docs/reconciliation.md).
- [Data](src/data/): scenario factories and Papa Parse CSV validation.
- [Dashboard](src/App.tsx) and [components](src/components/): React views, interactive balance bridge and native modal dialogs. Vite, Tailwind CSS and Lucide provide the build, styles and icons.
- [Tests](tests/): Vitest financial invariants, sample imports and React Testing Library workflow checks.

## Privacy and limits

Records and drafts live in browser memory; refreshing loses changes. There is no account, backend, automatic email, or connection to a university. Imports support CSV, not PDF or OCR. Suggestions compare words, not institutional codes or policy; users must confirm name-only matches. Uncertain allocations stay out of projections.

This tool is for informational purposes only. It is not an official university bill or financial aid determination.

ChatGPT and Claude assisted with initial brainstorming and product planning. Codex assisted with software implementation.
