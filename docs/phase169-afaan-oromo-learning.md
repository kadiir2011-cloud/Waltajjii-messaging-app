# Phase 169 — Afaan Oromoo Learning Content

## Goal
Make Waltajjii Learning genuinely usable in Afaan Oromoo by providing translated explanations and learning guidance, not merely translated course names.

## Content
- Add Afaan Oromoo course titles, summaries, categories, intended-audience guidance, prerequisites, objectives, and practical outcomes for all three starter courses.
- Translate all nine lesson titles and explanations, retaining practical Shaakala exercises.
- Add an in-page English / Afaan Oromoo content selector. Switching languages updates the catalogue and open course details without changing enrollment or saved progress.
- Keep English content available as the default and fallback.

## Safety and compatibility
- Reuse existing authenticated course endpoints and user-specific progress records.
- No new tables, migrations, dependencies, permissions, or API endpoints.
- Render all translated strings as text; do not interpret lesson text as HTML.
- Preserve the single Hub parent, dashboard landscape, and exact footer WALTAJJII™ · © 2026 · Oromia, Ethiopia.
- PR/staging only; no production deployment or live database changes.

## Acceptance
- All three courses expose Afaan Oromoo title, summary, audience, prerequisites, objectives, and outcomes.
- All nine lessons expose Afaan Oromoo titles and substantial explanations including a practical exercise.
- Language selection updates catalogue cards and course details while progress remains unchanged.
- Authentication, enrollment, per-user progress privacy, completion, and existing dashboard regression tests pass.


## Validation note
The course-detail response was kept in the existing authenticated route and its response structure was syntax-checked in the dedicated CI workflow after the initial implementation correction.
