# Release269 business-aware translation

Global constraints: Both apps, ar/en/tr/fr/ru; original Mark identity preserved; tenant scope and current session must be verified; source values, IDs, models, barcodes, prices and invoice snapshots are immutable under translation; manual edits are pinned; external text submission requires explicit online setting and actual server provider; no customer data in tests; every asynchronous result must match its source revision/tenant/session.

1. Shared deterministic semantic resolver, domain glossary, source/provenance metadata, protected literals and icons; research primary terminology and test ambiguity.
2. Narrow authenticated server settings/suggestions with durable quota/dedup, optional official provider and safe unavailable fallback.
3. Shared in-app translation settings and founder per-company controls, plus category draft integration; apply resolver to other explicitly descriptive display fields without altering source IDs/records.
4. Independent security and UI/meaning review, integrate269 entrypoint/cache/release notes, required tests/CI, then authorized backend/frontend deployment and public verification.

Release 268 is deployed through PR64 at merge commit `1b52c474a0fad0bae1695f57b35b78be6b066a71`, tree `ac560c26e9846e780bf12236f11795f7aad61923`. The three CI jobs and Pages succeeded; all 59 changed runtime files matched public deployment. Its six test-fixture fixes are carried into this worktree. Release 269 independent review closed at `75ee463` after two bounded correction rounds. Release 270 remains isolated.
