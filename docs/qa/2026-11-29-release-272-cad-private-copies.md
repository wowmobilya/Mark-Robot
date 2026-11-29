# Release 272 — personal CAD copies in My Files

Recorded: 2026-11-29. Status: **local implementation and focused verification complete; Release 272 is not yet deployed.** Current-head remote CI, merge, Pages publication and public-byte verification remain pending. Draft [PR #68](https://github.com/wowmobilya/Mark-Robot/pull/68) began with the specification; its initial specification-only commit is not the completed release artifact.

## Deployed baseline: Release 271

The completed Release 271 deployment was verified by the release owner before this increment began:

| Evidence | Observed result |
| --- | --- |
| Merged source | [Main `a94a0f630f5a09350700f04fd74d929c37435fbf`](https://github.com/wowmobilya/Mark-Robot/commit/a94a0f630f5a09350700f04fd74d929c37435fbf), through [PR #67](https://github.com/wowmobilya/Mark-Robot/pull/67) |
| Main quality run | [46218644420](https://github.com/wowmobilya/Mark-Robot/actions/runs/46218644420), successful |
| Pages run | [46218644198](https://github.com/wowmobilya/Mark-Robot/actions/runs/46218644198), successful |
| Deployed Edge | Version 28; all 50 source files matched the repository |
| Edge bundle SHA-256 | `a477c656c3829be0efbf942a70b5f490aa0aeb73c8f4bbf2dd897d01ccf0ec8b` |
| Applied additive migrations | `20261129030148`, `20261129030153`, `20261129030158` |
| Published frontend verification | All 33 checked public assets matched their source bytes |

These are completed Release 271 results. They do not establish deployment or remote CI success for Release 272.

## Release 272 product scope

Company Furniture CAD now provides explicit **Save private cloud copy** and **Open from My Files** actions when the verified company account has the existing file permissions. A copy belongs to the real signed-in account within its current company. It is not a shared company drawing or a shared revision history.

Each deliberate save creates an independent immutable project copy. It does not overwrite a previous file, establish a current-version pointer, or upload automatically. Existing local `.markcad.json` download/open remains available. Founder CAD continues to use its local project controls and receives no company private-file adapter or account impersonation.

Saving requires the existing file-view and file-edit permissions. Listing/opening requires file-view and file-export permissions. Both current client permission snapshots are checked, and the deployed My Files service independently enforces the real account and tenant boundary.

A temporary network failure, full storage, cancelled selection or rejected download preserves the current drawing. An upload may mark only its captured project state saved; newer edits remain unsaved. Opening a cloud copy validates the bytes and project geometry before replacement and respects the originating drawing state and any required discard decision. Account or company changes invalidate old private operations and clear the private list.

### Retry semantics

- An uncertain upload retry retains its original serialized text, filename and request UUID. A missing response must not create a second copy of the same attempt.
- After a definitive idempotency rejection, recovery requires confirmation before saving the current drawing as a fresh copy with a new UUID. The rejected packet is not silently repurposed.
- A changed drawing during an uncertain attempt requires a deliberate new-copy decision; later edits are not marked saved by an earlier upload.
- Both supported storage-quota error codes retain the drawing and produce the storage-full explanation.

The adapter accepts only bounded, digest-verified UTF-8 project bytes from the expected private storage origin and exact account/company path. Redirects, foreign signed URLs, oversized streams, invalid geometry and mismatched digests cannot replace the drawing. Signed URLs remain transient and are not presented as project data.

## Asset and CI integration

| Asset or metadata | Release 272 integration |
| --- | --- |
| `cad-workspace.js`, `cad-copy.js`, `cad-workspace.css` | Version 272 in both company and founder documents and the root precache |
| `cad-entry.js` | Version 272 in the company document and precache |
| `cad-cloud.js` | New version 272 company-only script, before `cad-entry.js`, and in the root precache |
| `cad-core.js`, `cad-recipe-core.js` | Remain at their unchanged version 271 |
| Root service worker | Cache identity `wow-furniture-v272-cloud` |
| Founder service worker | Release comment updated to 272 to change its installed bytes |
| Release notes | Version 272 registered for both surfaces in English, Arabic, Turkish, French and Russian |
| Document release identity | Both surfaces declare 272; founder visible version also reads 272 |
| Browser CI | `tests/cad-cloud-entry.browser.cjs` is in both explicit Chromium and WebKit workflow lists |

The browser fixture needs PGlite, already pinned as `@electric-sql/pglite` 0.5.17 in the root package and lockfile. The provider fixture's `createRequire` resolves that installed root dependency; no additional server dependency installation is needed in the browser jobs.

Existing CRLF line endings in HTML, service workers and CI configuration were preserved through byte-targeted edits. Release-note source retains its existing LF convention.

## Current local verification

| Gate | Current result and scope |
| --- | --- |
| Release source gate | Release **272**; **249** referenced assets and **175** parsed scripts; credential-pattern and client/server policy checks passed |
| Cache, release metadata and stale-version gate | **27 passed, 0 failed, 0 skipped** across `service-worker-install.test.cjs`, `release-notes.test.cjs`, and `release-version-gate.test.mjs` |
| CAD Node/PostgreSQL group | **25 passed, 0 failed, 0 skipped** across the current CAD test group, 2.94 seconds; executed by root and confirmed from its completed test log |
| Combined actual WebKit group | **36 passed, 0 failed, 0 skipped**, 21.93 seconds, across CAD workspace, the real cloud-entry fixture, founder manufacturing controller and manufacturing entrypoints; executed by root and confirmed from its completed log |
| Release 272 notes in actual WebKit | **4 passed, 0 failed, 0 skipped**; existing notes fixture was loaded in memory with its release set to 272, exercising both surfaces, all five languages, acknowledgements, storage-disabled behavior and focus/lifecycle controls |
| Independent security review | Reviewer reported **33/33** final focused checks passing and no remaining P0/P1/P2; this is separate reviewer evidence, not a new production operation |

The cloud-entry fixture uses the actual company cloud client, Edge file actions and PostgreSQL file service, with routed synthetic accounts and storage responses. Its scope includes linked-owner identity, exact UTF-8 save/open, invalid bytes/geometry, permission changes during token refresh and account switching during a pending read. No customer account, production upload or external provider delivery is implied by these tests.

The source/cache gate does not execute a deployment. Browser-engine coverage is not a claim of testing a physical phone. Current-head remote CI and published Release 272 bytes are still pending at the time of this record.

## Publication boundary

This increment reuses the deployed `files.upload`, `files.list` and `files.open` services. It needs no new SQL migration, Edge deployment, provider configuration or file-ownership grant. Publication proceeds through the exact reviewed source commit and remote CI, followed by matching frontend assets and public-byte verification.

Shared editing, shared revision history, automatic cloud upload, native DWG/STEP, CAM and new messaging providers are outside Release 272. Mark's original identity, voice profile and recordings are not changed by this increment.
