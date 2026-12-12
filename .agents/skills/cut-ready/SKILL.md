---
name: cut-ready
description: Create, revise, or preflight fabrication files for 2D cutting, physical graphics, formed parts, CNC machining, and 3D printing. Use for CAD solids, cut paths, print meshes, slicer handoffs, fit, and production requirements; not standalone technical documentation, digital-only graphics, NC-program qualification, or machine operation.
---

# Cut-ready fabrication

Deliver physical-part geometry that preserves design intent and is verified for its stated production stage. File validity, downstream interpretation, and physical qualification are separate claims. For audit-only work, report findings without changing or uploading artifacts.

## Route by deliverable

Load only the references needed for the next decision:

- Missing controlling inputs, reconstruction, or revision scope: [intake and revision](references/intake-and-revision.md).
- Parametric/scripted geometry, variants, or new export formats: [CAD generation](references/cad-generation.md).
- Profile cutting, vinyl, stencils, or operation paths: [2D preflight](references/2d-preflight.md).
- Printed physical artwork and contour-cut products: [production graphics](references/production-graphics.md).
- Solid CAD, formed sheet, or CNC parts: [3D preflight](references/3d-preflight.md).
- Print meshes, configured slicer projects, or inspected slices: [additive preflight](references/additive-preflight.md).
- Producer requirements, finishing, upload previews, or physical proofs: [vendor handoff](references/vendor-handoff.md).

## Verify the requested stage

Start with the accepted revision, process, units, material, interfaces and tolerances that control the work. Identify physical pieces, joins and CAD bodies. Distinguish measured and specified inputs from calculations, reconstruction and assumptions. Resolve unknowns before committing the affected feature. Continue independent work.

- **Local review.** Reopen the supplied or exported bytes independently. Compare units, transforms, orientation, bounds, topology, operation assignments and expected features with the specification. Measure critical dimensions and feature coverage. Report the location and observed extent of failures, including missing features or unexpected healing.
- **Visual inspection.** Render the imported result in views or sections that expose openings, clearances and adjacent features. Distinguish display and tessellation artifacts from geometry defects.
- **Reconstruction.** Register matching views to common datums. Report how the axes of openings and joints align in section. Compare opening planes, which pieces meet, silhouette and negative space.
- **Revision.** Preserve the original. Derive variants from the accepted source, record process transformations and verify unaffected features. After a correction, rebuild derivatives and repeat affected checks. For substantial or consequential geometry changes, use independent review when authorized and available. Supply the brief, evidence and raw exports without suggesting findings. Disclose any review gap.
- **Downstream handoff.** Check current requirements for the exact producer, service and material. Inspect the requested supplier or slicer interpretation, including effective settings and overrides in the target application. Opening the file alone proves only that it loads. If blocked, finish local checks and identify the outstanding stage. Ask before substituting another format or process.
- **Delivery.** Supply the checked revision, useful preview and editable source when needed. Verify that any hosted artifact matches the checked part, variant and revision.

## Boundaries

- Keep conversion separate from redesign. Obtain agreement before changing geometry outside the requested scope.
- Use source-backed process limits. Do not invent tolerances, clearances, bend rules, tooling limits, or printer settings. Do not apply kerf, shrink, bend, or finish compensation unless the workflow explicitly requires it; prevent double compensation.
- Do not laser-process ordinary PVC/vinyl. Use a suitable non-laser route unless the exact material and machine operator explicitly establish laser compatibility.
- Keep production geometry free of proof-only overlays and render-only repairs. Do not conceal missing physical features with caps, shading, or hidden bodies.
- Upload, order, proof approval, and machine execution are separate actions. Stay within the user's authorization; this skill does not authorize them.

## Handoff status

Give a concise status for each materially different artifact/process, followed by passed checks and material gaps:

- **Ready for the stated stage:** All applicable digital and downstream checks for that named stage passed. Name the stage, such as cut-file handoff or inspected slice; do not imply physical qualification.
- **Locally preflighted:** Geometry/export checks passed; required vendor, slicer, or other downstream interpretation remains unverified.
- **Draft / reconstruction:** Intent or controlling inputs remain provisional.
- **Blocked for the stated stage:** A missing input or failed check can materially change the part or make that stage unsafe.

For fit or performance claims, report the physical evidence separately. Where uncertainty or failure consequence warrants a physical proof, identify the relevant coupon, prototype, or first-article check. A digital pass cannot stand in for it; honest limited-stage delivery may still proceed.
