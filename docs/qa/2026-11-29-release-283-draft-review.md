# Release 283 composer recovery

## Reproduced on release 282

Two native Chromium persistent-profile tests used synthetic messages and the production registry, transport, IndexedDB and chat workspace.

- After an authorized room opened, the fixture disconnected, typed an ordinary draft and waited 1.2 seconds. No cloud draft call or send ran. After closing and reopening the browser process with the cloud held, the room returned and the editor was empty.
- A room opened with a server draft at revision 2. Send posted one message, advanced the server draft to an empty revision 3 and left a posted receipt on disk. The connection dropped before the feed refreshed. A cold offline reopen restored the sent text from the cached revision 2, with no message pending.

## Recovery contract

IndexedDB v4 adds one composer row per account and authorized room. A non-extractable device key encrypts the text, selected mention identities, draft state and original server revision. An HMAC identifies the room record. AES-GCM authenticates the owner, binding seal, room key, edit stamp and composer purpose. Reads recheck the active binding, roster and stamp after decryption. Room removal purges its checkpoint. Account revocation purges that principal’s composer records. The cache eviction and visible-folder mirror paths exclude composer rows.

Each local change compares the last observed stamp in a strict transaction. An intentional empty draft has a new stamp. A stale editor cannot replace a newer edit or re-create a cleared draft. Each explicit send captures its expected stamp. The outbox enqueue consumes that exact version and writes a sent marker in the same strict transaction, even when text originated solely in a server feed. A different current stamp leaves the newer checkpoint intact. A failed transaction retains the editable draft. Checkpoint identity travels in the internal transport mode. The server request, request ID and FIFO command stay unchanged. A malformed delivery receipt keeps the original command pending and retries it with the same UUID.

On reopen, the composer restores the local checkpoint before applying cached feed preferences. A sent marker blocks obsolete cached draft text. Local edits reconcile with a verified server draft using their original revision and selected mentions. A newer conflicting draft requires the author’s choice. An unsent checkpoint never becomes a send command without user input.

Reply, edit, attachment and production contexts do not checkpoint a contextual caption as ordinary input. A removed quote keeps its text in the current editor and offers the existing **Use as regular message** action. Leaving without that choice restores the prior ordinary draft. An unresolved quoted reply retains its text, target and request ID across a feed refresh. PostgreSQL’s signed 64-bit message ID bound applies to the workspace, online fallback and durable delivery paths.

## Verification

All fixtures use synthetic users, rooms and messages. The native runs launch a persistent browser profile, terminate the browser process and reopen the same directory. The v3 upgrade fixture holds an open v3 connection with an encrypted pending command, observes the version-change close, then decrypts the original command under the same identity seal after upgrade.

- The offline platform unit suites cover owner and room access, offline-grant boundaries, explicit empty drafts, stale CAS, atomic failure rollback, ciphertext/metadata tampering, lost keys, cache eviction, mirror exclusion, upgrade compatibility and retried malformed message acknowledgements.
- The draft browser suite covers disconnected restart, remote conflict selection, deliberate clearing, posted server-origin text, contextual reply isolation, competing tabs and older sends, device storage failure, and source removal with and without explicit conversion.
- The historical-reply regressions also exercise a paused ordinary server autosave crossing into Reply, a malformed receipt followed by another device's draft refresh, an oversized message ID, and immutable text/file retry.

The populated external-folder fixture decrypts both the MRC1 envelope and its feed page using the fixture's non-extractable key. The exported page retains posted messages and display preferences. Before export, the store strips every draft preference and the associated delta state from its temporary copy and reseals it. The browser's private cached feed retains the original server draft and mentions.

The deleted-room regression holds an older roster response, confirms a deletion in another request, then disconnects. The scoped transaction removes the room from its cached inbox and roster, deletes its checkpoints and room pages, and quarantines its pending commands. The stale response cannot restore access. A second tab can still recover a different room's messages, draft and pending command offline.

### Results

| Scope | Result |
| --- | --- |
| Offline platform and device-folder unit suites on the repaired data files | 63 passed, 0 failed |
| Chromium draft, reentry, live-target and timeline suites on workspace snapshot 94dff76 | 40 passed, 0 failed |
| WebKit on the same four suites and workspace snapshot | 39 passed, 0 failed, 1 skipped because this engine lacks the directory picker |

The native snapshot results precede the final integration changes for captionless files and distinct contextual text. The release-wide exact-head checks cover the final integrated workspace.

| Data file | SHA-256 |
| --- | --- |
| modules/platform/offline/store.js | de56dd27264814c7dc6155fd1fcc3e8ed46573ec232c43dd19b789b89740b3aa |
| modules/platform/offline/transport.js | 6c25f2a4893d7ec0d6c4ac9e693848c572d77f0b5059fe677f03890ee5008883 |
| tests/offline-platform.test.mjs | 64aceaa0ea3b700c0247dc9d775d1789593f492ff88102d684d504ba223412e1 |
| tests/device-folder.test.mjs | cdc3c10f370a15f2cef89b27eeaecb60efd638c36650f4e2b81f80e009dcff22 |
