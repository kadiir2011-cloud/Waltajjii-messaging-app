# Phase 168 — Learning Course Details & Guided Study

## Goal
Make each Learning course opening useful and self-explanatory by showing structured guidance before the learner begins.

## Included
- Add audience guidance, prerequisites, learning objectives, and practical outcomes to each existing starter course.
- Return course guidance through the existing authenticated course-detail endpoint.
- Present the overview in accessible, responsive sections using text-only DOM construction.
- Retain the existing catalogue, enrollment, lesson content, per-user progress, completion, and undo-completion behavior.
- Add API regression assertions for the new metadata.

## Security and preservation
- Reuse the existing authenticated /api/learning/courses/:courseId endpoint and its Cache-Control: no-store response.
- No new endpoint, permission, database table, migration, dependency, or user-data change.
- Metadata is authored in the existing course definitions and does not alter existing enrollment or progress records.
- Keep Learning beneath the single Waltajjii Hub sidebar parent.
- Preserve the mountain-and-green-valley dashboard landscape and exact footer: WALTAJJII™ · © 2026 · Oromia, Ethiopia.
- PR/staging only. No production service, database, secrets, or Render configuration changes.
- Do not touch the separate MySQL 8 migration-preparation project.

## Acceptance
- Each published starter course returns non-empty audience, prerequisite, objective, and outcome information.
- Course overview is readable at desktop and mobile widths and works with keyboard navigation and reduced-motion preferences.
- Existing authentication, enrollment, privacy-separated progress, completion, and undo-completion tests remain green.
- Authenticated browser acceptance and isolated staging verification remain separate release gates.
