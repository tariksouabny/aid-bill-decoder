# How reconciliation works

An award owns its installments, each with a term, expected amount and optional date. A statement entry has one positive amount and one direction. A matching decision belongs to a transaction ID, not to an amount. All totals use safe integer cents; dates are compared as validated ISO calendar strings without local timezone conversion.

## Recorded and conditional values

1. Select statement entries for the term posted **on or before** the as-of date. Recorded balance = all charges − all credits. Unassigned credits still count. A negative result is a credit balance.
2. Expected aid = the sum of scheduled installments for the term, not the sum of annual award amounts.
3. For each award, net posted aid = linked credits − linked charges. A linked charge is a reversal. A tuition charge is not a reversal because of its name.
4. Signed difference = expected − net posted. Retain a negative difference to explain an excess.
5. Conditional balance = recorded balance − remaining aid on resolved awards. Future dated installments may contribute; they are not promises. Exclude the **entire affected award** pending review, rather than estimating the unmatched portion. A credit with no plausible candidate can hold all term awards for review.

## Matching and status

A confirmed decision overrides the source ID. Otherwise only a valid same-term award ID automatically matches. For suggestions, lowercase, replace punctuation with spaces, and compare sets of words, retaining distinctions such as “Plus.” Rank by shared words divided by the union of words (Jaccard overlap); keep scores of at least 0.30, breaking ties by ID. This is a ranking rule, not a probability. Dates and amounts are shown for comparison, not used as standalone matching evidence.

Each transaction has at most one link. Changing its amount preserves confirmation; changing its term, posting date, description, type or source award ID clears the saved decision. Marking an entry unrelated excludes it from award totals but never from the bill.

**Needs review** takes priority for ambiguous links, missing or inconsistent allocations, negative net aid, excess credits or multiple installments in one term. The latter are not assigned to individual installments by guesswork. Otherwise exact coverage is **Posted**, positive partial coverage is **Partly posted**, and zero coverage is **Not yet due** on or before its expected date, **Unmatched** after it or if undated. Undated does not mean late. Reversals remain visible in the award's linked records.

## Cost and intended scale

A suggestion is not evidence that a different award can safely be projected. Until a posted credit is assigned or marked unrelated, every award with a positive difference is held back. An explicit ID paired with another same-term award's exact normalized name also requires confirmation.

For T term transactions and A term awards, ranking up to A suggestions per entry costs O(T × A log A) for bounded description lengths. Reviewing each award against all candidate lists can cost O(T × A²) in the dense case. Retained suggestions occupy O(T × A) space. This is an in-memory tool for individual statements, not a batch institutional accounting system.
