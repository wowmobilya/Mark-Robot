# CAD private cloud copies — Release 272

## Authorized goal and baseline

The owner renewed permission to continue development and correct useful gaps after Release 271 was deployed. The concrete next improvement is explicit save/open of private CAD project copies through the existing My Files service. Baseline `a94a0f630f5a09350700f04fd74d929c37435fbf` is deployed: main and Pages CI pass, all 33 checked public assets match, and Edge 28 has 50 source files matching the repository.

This increment requires no SQL migration, new provider, credentials or changes to file ownership rules.

## Product contract

- Company CAD offers **Save private cloud copy** and **Open from My Files** when the current verified account has the required existing file permissions.
- Each save creates an immutable copy. The UI must not imply shared company storage, overwrite, a current revision pointer or automatic synchronization.
- Existing local project save/open remains available. Founder CAD has no private-file adapter and does not acquire a tenant account or owner impersonation.
- Cloud copies remain in the same account and company boundary already enforced by My Files. No file upload or remote opening occurs without a deliberate user action.
- Failed requests, quota rejection, uncertain network outcomes, dismissed selection or an edited drawing during a read must preserve the current drawing.
- A saved full-project copy may mark only the exact captured project revision clean. Later edits remain dirty.

## Existing service evidence

`files.upload` accepts valid UTF-8 `.markcad.json` as `text/plain` / `document`, stores immutable bytes with SHA-256 and supports a caller-provided idempotent UUID. `files.list` and `files.open` restrict records by both current tenant and real file owner. A document read needs `files.view` and `files.export`; upload needs existing view/edit authority. There is no replace, expected-revision or shared-project-lineage API.

The actual CAD export → Edge upload parser → CAD project parser round trip accepted a synthetic project, and the existing files core/PostgreSQL privacy and safe-retry suite passed 5/5 during feasibility review.

## Optional UI adapter

`adapter.privateCopies` is optional and exposes:

```js
{
  canSave(), canOpen(),
  save({name,text,requestId},{assertAuthorized,signal}),
  list({offset},{assertAuthorized,signal}),
  read({id},{assertAuthorized,signal})
}
```

Save returns an immutable file identity/name/time. List returns bounded CAD candidates and a next offset. Read returns verified project text and its name. CAD parses through the existing strict project parser before any replacement.

The UI pins exact serialized text, filename and UUID for an uncertain save retry. Both layers check the same original scope around every asynchronous boundary. Signed downloads are origin/redirect/size/digest checked and are never persisted as project data or exposed in labels. Cloud opening commits only after current authority, unchanged originating project revision and any required discard confirmation still agree.

A definitive retired-request response preserves the drawing and explains that the former save cannot be retried. A later explicit save must ask before creating an independent copy with a new UUID; declining sends nothing. This recovery must never rotate an uncertain network attempt automatically.

## Ownership and review

- CAD UI specialist: workspace, copy, styles and actual browser regressions in the isolated UI worktree.
- Transport specialist: isolated `cad-cloud.js` adapter and meaningful permission, signed-byte and retry regressions.
- Independent experience reviewer: scoped lifecycle and permission design review, then final code review.
- Root: CAD entry wiring, actual combined fixture, cache/release consistency, source integration, CI, publication and actual public-byte verification.

## Acceptance gates

1. Own-company/own-account snapshots only; permission revocation and identity change fence requests and clear private list state.
2. Exact project text and immutable UUID on retry; no duplicate uncertain retry, no silent overwrite, no extra file grants.
3. Invalid, oversized, mismatched-digest or redirected foreign content cannot replace a drawing.
4. Scope/revision change during upload, listing or reading cannot mark a newer project saved or overwrite it.
5. Offline/error/quota/cancel retains the drawing; cloud save is never automatic.
6. Five-language desktop/mobile controls remain readable and keyboard/touch usable. Founder CAD shows no unsupported cloud controls.
7. Current-head source/transaction, Chromium and WebKit CI, followed by actual published-asset verification.

SMS/WhatsApp/automated telephone configuration, shared project editing, native DWG/STEP and CAM remain outside this increment.
