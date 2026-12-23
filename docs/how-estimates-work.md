# How estimates work

AidTrace uses validated ISO dates and safe integer cents. It compares records you provide in this browser; it does not retrieve information from a school or determine whether aid will be paid.

## From award letter to bill

1. The statement balance is all posted charges minus all posted credits for the selected term and date. An unmatched credit still lowers the statement balance. A negative result is a credit balance.
2. The annual total is reduced by amounts not allocated to the selected term. A grant's expected bill credit is its installment.
3. For a loan, the estimated fee is `floor(installment cents × fee percent ÷ 100)`. The estimated bill credit is gross installment less that fee. This is an estimate, not a promise of disbursement.
4. Work-study is paid as wages for hours worked. It is excluded from expected bill credits, remaining aid, estimates, and drafted questions.
5. The term expectation is the annual total minus other-term amounts, loan fees, and work-study. The displayed components use the same cent arithmetic, so the breakdown adds up exactly.

## Posted aid and questions

For each grant or loan, net posted aid is linked statement credits minus linked charges. A linked charge is treated as a reversal; a tuition charge is not a reversal just because of its description. A status is **Fully reversed** when linked charges offset all linked credits. The signed difference is expected bill credit minus net posted aid, so overpayments remain visible as negative differences.

When reversals exceed gross linked credits, preserve the signed difference for diagnosis but withhold collectible outstanding aid on that award. A $1,500 credit offset by $1,700 in charges is a $200 excess reversal, not $1,700 of expected future cash. For all other awards, outstanding = max(expected − net posted, 0) and excess = max(net posted − expected, 0). Sum these separately, never netting an overpayment against another award. A missing allocation is unknown, not a promise of zero. A known term amount entered manually can leave an unallocated annual remainder; it is not a fictional other semester.

The projection has three states: no statement, pending review, and available. Only an available projection contains a numerical balance: statement balance minus eligible remaining aid. Pending matches, overpayments, negative net postings and allocation conflicts withhold the whole forecast. An estimate does not establish that a reversal will be restored. Gross matched credits, reversals, unrelated payments and unassigned credits stay separate.

## Matching and status

A saved decision overrides the source ID. Otherwise only a valid same-term award ID automatically matches. Suggestions lowercase the description, replace punctuation with spaces, and compare word sets, retaining distinctions such as “Plus.” Candidates with at least 0.30 Jaccard overlap are ranked by score, then ID. This is a ranking rule, not a probability. Dates and amounts are shown for comparison, not used as standalone matching evidence. Work-study is never offered as a bill match.

Each statement entry has at most one link. Changing its amount preserves a confirmation; changing its term, posting date, description, type, or award ID clears the saved decision. Marking an entry unrelated excludes it from award totals but never from the statement balance.

**Needs review** takes priority for ambiguous links, missing or inconsistent allocations, negative net aid, excess credits, or multiple installments in one term. The latter are not assigned to individual installments by guesswork. Otherwise exact coverage is **Posted**, positive partial coverage is **Partly posted**, and zero coverage is **Not yet due** on or before its expected date or **Unmatched** after it or when undated. Undated does not mean late. Reversals remain visible in the award's linked records and drafted questions ask why a linked amount was reversed.

## Scope

Until a posted credit is assigned or marked unrelated, every award with a positive difference is held back from the estimated balance. An explicit ID paired with another same-term award's exact normalized name also requires confirmation.

For T term transactions and A term awards, ranking suggestions costs O(T × A log A) for bounded description lengths. Reviewing each award against all candidate lists can cost O(T × A²) in the dense case. Retained suggestions occupy O(T × A) space. AidTrace is an in-memory tool for individual statements, not a batch institutional accounting system.

## Reviewed documents and saved copies

PDF import extracts positioned text, groups lines by page and maps recognized financial columns. Annual totals, term allocations and account activity are distinct. Negative signs without a reliable direction require review. A repeated candidate starts excluded; source text and page numbers remain visible during review. The sample action and uploaded PDFs use the same worker and parser. After confirmation, only domain records and decisions enter the workspace, not the document bytes.

A version-1 JSON workspace carries a name, selected term and date, synthetic indicator, awards, statement rows, and matching decisions. Restore checks safe cent bounds, real dates, types, uniqueness and same-term assignment targets before replacing active records. Local saving and JSON export are explicit actions. Display references do not participate in matching.
