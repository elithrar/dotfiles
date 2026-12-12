# Sheet layout and release review

## Compose the sheets

- Select physical page size, orientation, view scale, and reading size before layout. Use the fewest sheets that remain legible. Keep a small termination assembly coherent on one sheet when practical; split only for clarity, with explicit cross-references.
- Use a restrained border and keep the margins and title-block layout consistent across sheets and revisions. Include the actual project/part title, sheet identity, revision, date and author. Keep a short revision table and blank future rows when useful. Do not invent document numbers, checkers, approval signatures, or certification.
- Use the owner's lettering and line conventions where specified. Otherwise use technical uppercase labels and a legible engineering or monospace face. Use consistent line weights and symbols that read in monochrome. Preserve the exact case of identifiers and units (e.g. `0.75 mm²`, `24 V`, `mA`) in the export, including uppercase table styles.
- Distinguish geometry, conductors, hidden features, centres, boundaries, dimensions and leaders. Terminate leaders precisely. Give the drawing most of the sheet. Key unfamiliar symbols near the view or in a compact legend.
- Verify the actual requested font and permitted embedding, outlining, or redistribution. If unavailable, obtain approval for a substitute unless a fallback is already authorized.
- Size lettering in physical sheet units. Verify exported glyphs, symbols, and clearances, including font substitution. A font-family declaration or anchor coordinate does not establish the visible result. Move annotations or reroute conductors; never mask an ambiguous connection with a white text box.
- Label diagrammatic views and state scales and units where applicable. Give each table a purpose and explicit headings. Put shared units in the header, keep each identifier intact and repeat headers and the assembly identity across continuations. Check the longest tag, part number and note in the exported cells at the smallest intended print size.

## Mandatory release gates

For issue of a drawing or an explicit release review, record each applicable gate as PASS, FAIL, or UNVERIFIED with concise evidence tied to the exact output revision. Use N/A only with a reason. Missing evidence is not PASS; a checklist tick or generator assertion is not evidence.

1. **Purpose and scope:** The document answers the requested build/inspection question; required functions, interfaces, and accepted invariants are retained. A schematic alone fails a request for physical terminations.
2. **Technical definition:** The relevant electrical/mechanical checks pass. Every controlling connection or feature is unambiguous and supported. Unknowns that can change build or safety prevent build-ready status.
3. **Internal agreement:** Views, terminal schedules, dimensions, identifiers, quantities, descriptions, notes, BOM, and model/source agree. Trace every endpoint or critical feature both ways. Check required standard notes for omissions and shortened notes against the controlling detail or specification. Stale text fails even when the source data is correct.
4. **Export and pixels:** Reopen the actual final export through an independent reader/render path. Check page size, units, scale, orientation, and content against source. Inspect every rendered sheet at intended reading size and enlarged critical details. Reject clipped or missing glyphs, collisions, hidden endpoints, ambiguous crossings, detached leaders, and unreadable density. Text extraction and geometry checks supplement, never replace, pixel inspection. Viewer “100%” is not calibrated physical size.
5. **Independent challenge:** For a new or materially revised drawing, use an authorized independent reviewer who receives the brief, primary inputs, and raw final exports, not the author's verdict or a list of expected defects. Review technical meaning and drafting separately. Require specific locations and evidence, investigate disputed findings against source and pixels, and correct genuine defects before issue. For a review-only request, report defects and withhold a pass until corrected. Pass this release gate only after material findings are resolved and rechecked. If independent review is unavailable, mark this gate UNVERIFIED.
6. **Final identity and recheck:** After any correction, regenerate dependent outputs and repeat every check the change could invalidate, including rendered review. Deliver only the exact reviewed revision. If uploaded/published, verify the returned asset or served version and remove conflicting obsolete instructions within authorized scope. Do not reuse a previous PASS for a changed file.

## Handoff

Lead with drawing-review status. For issue, deliver the requested editable/vector artifact plus a readable render. State material unresolved inputs and the next required proof succinctly; put intended-use restrictions on the artifact itself where a detached copy could otherwise mislead. Do not offload fixable drawing defects as user homework.

- **Drawing review PASS:** All applicable gates passed for the stated purpose. Name that purpose, such as concept, prototype assembly, or build/inspection.
- **Draft / UNVERIFIED:** An applicable gate lacks evidence; identify what remains and restrict use accordingly.
- **FAIL / blocked for intended use:** A contradiction or defect can mislead manufacture, assembly, or inspection; correct it before release for that use.

Report physical qualification separately: fit, load, thermal behavior, workmanship, environmental rating, and regulatory approval require their own evidence. A reviewed drawing, a recognized symbol, or professional styling establishes none of these by itself.
