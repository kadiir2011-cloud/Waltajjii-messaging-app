# Phase 197 — Ethiopia-focused Digital Ecosystem

## Goal
Develop Waltajjii into a useful Ethiopia-focused digital ecosystem while preserving the existing messaging, calls, communities, learning, Marketplace, Business directory and Hub capabilities. All implementation and acceptance testing must happen on isolated staging first. Production remains unchanged until the user explicitly approves a release.

## Baseline audit (Phase 196-era code)
- The existing public "Ethiopia: Land of Origins" map is implemented in `public/phase184-ethiopia-map.js`, `public/phase184-ethiopia-map.css` and `public/phase184-ethiopia-map-data.js`.
- The map currently contains 14 regional/city administration geometries and 38 destination entries.
- Existing catalogue entries include Jimma Abajifar Palace, Sof Omar Cave, Melka Kunture, Bale Mountains National Park, Asella, Shashemene, Bale Robe, Munessa (Kersa), Ethiopian Airlines at Bole and Assab as an explicitly historical reference in present-day Eritrea.
- The existing map supports region/place selection, keyboard activation, search, kind filters, pan and zoom, and OpenStreetMap search links.
- The existing map test is `test/phase184-ethiopia-map.test.js`.
- The current destination map is a curated catalogue, not yet a complete authoritative gazetteer or live map service. Administrative names, boundaries, descriptions, coordinates and historical notes need editorial review before representing them as definitive.
- The broader ecosystem already has code for Marketplace, Learning, Business directory and Hub posts. Code presence is not proof that every feature is enabled or operational on production.

## People, culture and visual representation
- Whenever a Waltajjii visual includes people, foreground Oromo people prominently and respectfully, reflecting their central place in the product's Ethiopian cultural context.
- Oromo representation must be authentic, varied and non-tokenistic: include women and men, different ages, urban and rural settings, contemporary life and cultural contexts; avoid reducing Oromo identity to a single costume or stereotype.
- Continue to represent Ethiopia's other peoples accurately and respectfully in relevant regional, historical and cultural contexts. Foregrounding Oromo people must not erase or misrepresent other communities.
- Do not infer a person's ethnicity from appearance. Use explicitly contextualized, consented or commissioned imagery and accurate captions.
- For people-centric imagery, review regional clothing, language, place names, architecture and cultural objects with knowledgeable local contributors where practical.

## Delivery sequence

### 197A — Land of Origins quality and content
1. Audit map and catalogue data, accessibility, mobile layout, keyboard controls, filtering and destination details.
2. Add a structured directory experience: regions, cities, heritage, nature, transport and cultural destinations.
3. Expand Oromo-relevant geography, history, heritage, language and living-culture content, including Arsi, Jimma, Bale and other Oromo areas, with balanced national coverage.
4. Preserve the agreed Munessa (Kersa) hometown description and the Assab historical-status clarification.
5. Add source/attribution fields and a content-review workflow for place records; distinguish official boundaries from curated points of interest.

### 197B — Learning and knowledge
1. Audit the existing Learning API and UI before extending it.
2. Add institution/course/resource discovery, language filters and transparent publisher/institution attribution.
3. Prioritize Afaan Oromoo learning and resources while supporting Ethiopia's other languages and English.
4. Preserve account, access-control and moderation rules; do not publish placeholder courses as real resources.

### 197C — Marketplace and local commerce
1. Audit current Marketplace schema, APIs, media upload/preview and location catalogue.
2. Validate seller identity/verification states and distinguish verified organizations from ordinary sellers.
3. Improve local discovery and listing details without exposing private seller data.
4. Add order/transaction tracking only after the underlying workflow and payment responsibilities are defined.

### 197D — Events and opportunities
1. Complete staging acceptance of Events, Services and Opportunities.
2. Add regional and city discovery, deadline clarity, publisher attribution and report/moderation flows.
3. Clearly distinguish reviewed opportunities from external links that Waltajjii has not independently verified.

### 197E — Integration, accessibility and release
1. Test cross-navigation and session behavior among all four pillars and existing communication features.
2. Run automated tests, responsive checks, keyboard/screen-reader checks and role-based API tests.
3. Verify staging database backup/restore and migration safety before any schema-changing deployment.
4. Produce a test report and rollback plan. Production release requires separate explicit user approval.

## Acceptance criteria
- Existing functions remain intact; no removal or silent replacement of current modules.
- Ethiopia map and directory work on desktop and mobile, including search, filters, keyboard navigation and clear empty/error states.
- Place records carry source/attribution and clear administrative/historical context.
- Oromo people are foregrounded respectfully in people-centric visual assets while Ethiopia's other communities remain accurately represented.
- No fake/sample listings are presented as live opportunities, courses, businesses or events.
- New data and features are tested on isolated staging with role-based permissions and regression coverage.
- No production environment variables, database, deployment or user data are changed as part of this phase until explicit release approval.
