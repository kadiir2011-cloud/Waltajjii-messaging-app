# Ethiopia town and locality gazetteer — import contract

This file defines the town/locality layer for Waltajjii Marketplace. It is intentionally separate from administrative boundaries: a town is a populated place, not automatically a woreda or zone.

## Current status

- Active administrative seed: 14 regions, 104 zones, and 1,130 woredas. The contested ET99 branch is excluded.
- The upstream administrative snapshot contains 15 regions, 107 zones, and 1,148 woredas before that exclusion.
- Town rows: 0 imported. Do not treat this as a complete town directory.
- ESS July 2023 audit currently extracts 972 individual town rows while the report states 973; male, female, and total population sums reconcile exactly. The count discrepancy remains unresolved, all extracted rows remain inactive, and no town records are imported. This does not block the administrative-location catalogue; sellers can use “Other locality” until a town gazetteer is verified.
- The data snapshot retains source identifiers and parent links for administrative records.
- The town CSV is a header-only import template until town rows are sourced, matched to woredas, deduplicated, and reviewed.

## Preferred town sources

1. Ethiopian Statistical Service (ESS), *Population Size of Towns by Sex, Region, Zone and Weredas: July 2023*: https://ess.gov.et/download/population-size-of-towns-by-sex-as-of-july-2023/ . This is the primary candidate source for named towns and their region/zone/woreda context. Population estimates are historical attributes, not required for Marketplace location selection.
2. Ethiopian Ministry of Agriculture Datahub, *Ethiopia Towns* (EGII/SSGI catalogue): https://data.moa.gov.et/dataset/ethiopia-towns . Catalogue metadata does not state a reuse licence; obtain permission/confirm terms before importing.
3. GeoNames-derived populated-place gazetteers can supplement spelling aliases and coordinates, but their place records must not be silently equated with official town status.

## CSV fields

- `id`: stable Waltajjii-generated identifier (not a mutable display name).
- `parent_woreda_id`: reference to a seeded woreda when confidently matched; nullable for city administrations or unresolved parentage.
- `name_en`, `name_local`: display names; preserve the source spelling.
- `alternate_names`: semicolon-separated aliases, never used as primary keys.
- `latitude`, `longitude`: optional WGS84 coordinates.
- `source_name`, `source_record_id`: provenance.
- `verification_status`: `source_listed`, `matched_to_woreda`, `reviewed`, or `needs_review`.
- `active`: whether the locality appears in seller-facing pickers.

## Import safeguards

- Never infer a town's parent woreda from name similarity alone.
- Preserve source town names even when the spelling differs from the woreda name.
- Deduplicate by source identifier and parent context, not by name alone.
- Keep city administrations and special woredas representable without a zone.
- Do not show unreviewed localities as official administrative units.
- Keep an "Other locality" option so sellers are not blocked by a missing town.
- Record the source version/date and the import transformation in every release.

## Attribution

Administrative divisions: Open Admin Data, Ethiopia Administrative Divisions, CC-BY-4.0, https://github.com/open-admin-data/ethiopia-administrative-divisions .

Town names/population source to be imported after extraction and review: Ethiopian Statistical Service (ESS), July 2023 town population tables, linked above.


## Automated ESS extraction audit

The reproducible extraction workflow is `.github/workflows/phase172-ess-town-gazetteer.yml`. It downloads the ESS July 2023 source, runs `scripts/marketplace/extract_ess_towns.py`, and uploads CSV plus JSON audit artifacts. Workflow execution and artifact review are required before importing town records; generated records remain inactive and require review.
