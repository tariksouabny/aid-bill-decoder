# Threat model

## Assets

AidTrace processes and displays award records, statement transactions, optional bill due dates, draft inquiries, and exported or saved workspace JSON. The main assets are financial data accuracy, saved local data, and the browser session.

## Untrusted inputs

- **PDF files:** Parsed with PDF.js in the browser. Files can be malformed, password-protected, oversized, truncated, or contain misleading text. The app limits each text-based PDF to 12 MB and 30 pages and does not perform OCR.
- **CSV files:** Parsed in the browser with PapaParse. Files can contain malformed rows, conflicting identifiers, hostile strings, invalid dates, or unsafe amounts. The app limits each file to 2 MB and 10,000 rows and validates required fields and safe cent values.
- **Workspace JSON:** Restored JSON can contain type conflicts, duplicate IDs, invalid dates, unsafe amounts, orphan assignments, oversized text, or prototype-like keys. The decoder validates version, types, sizes, uniqueness, dates, and assignment targets before restore.
- **Browser `localStorage`:** Saved workspace JSON is read from and written to the browser profile. A malicious or modified browser profile can change it. Saved workspaces are **unencrypted** and are readable by anyone who can access that browser profile.

## Mitigations

- All processing stays in the browser; there is no backend, account system, analytics, or university connection.
- Integer-cent arithmetic and safe integer bounds prevent silent floating-point and overflow errors.
- React text rendering avoids direct HTML execution for imported names and descriptions.
- PDF extraction uses PDF.js, does not save raw PDF bytes, and requires user review before records replace the active workspace.
- Workspace and CSV imports replace records only after validation.
- The production index is served with a default-deny Content-Security-Policy permitting only same-origin scripts, styles, workers, images, fonts, and connections. The policy uses no `unsafe-eval`, sets `base-uri 'none'`, `form-action 'none'`, and `object-src 'none'`.

## Limits

PDF recognition can fail or misclassify text. CSV and workspace validation does not prove that source documents are truthful or that an award will post. PDF.js is not a scanner and does not add OCR. Browser storage is not a confidential vault. Exported JSON is plain financial data.

GitHub Pages is static hosting and cannot add response headers. Therefore the CSP is delivered by a production HTML meta tag. GitHub Pages limits this enforcement to the page document and does not provide response-header CSP.
