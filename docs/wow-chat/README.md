# WOW CHAT

The standalone entry at `/chat/` shares Mark Robot sessions, chat rooms and invoice records. Use the same company login. The mobile wrappers, signing material and native packaging workspaces are private.

## Attachments

On Android 10 and later, open an attachment in WOW CHAT 1.0.14 and tap Download. Look under Downloads → WOW CHAT → Images, Video, Audio or Documents. A category appears on its first successful export. On earlier Android versions use the existing system save flow. Only the native iOS build can expose its Documents directory in Files. A Safari shortcut still uses browser download or Share → Save to Files.

A download is a user-owned copy. It may remain available after sign-out. Use the system Files app to remove it. Merely receiving or viewing a message never exports its contents. Do not store chat caches, credentials or authorization data in the visible folder.

## Preparation

The owner chooses individual viewers, editors and price access. Removing an underlying permission cancels the corresponding grant. Regrant it explicitly after restoring the role. A changed specification invalidates that line's earlier readiness. Correct malformed quantities in the original invoice. A review flag means the totals are unknown. Refresh any order that was already open during migration.

The local guide compares remaining units across the validated order, ties in document order. It shows the closest partially prepared line and largest outstanding quantity, without duplicate suggestions. It never modifies data or calls a model. Leaving the authorized view ends the session for unsaved quantities. After a timeout, review the server state before submitting.

```mermaid
flowchart LR
    Browser[Browser / phone] --> Chat[Shared chat workspace]
    Chat -->|authenticated request| Edge[wow-cloud]
    Edge -->|actor and workspace| RPC[Proforma service]
    RPC -->|read| Invoices[Invoices]
    RPC -->|versioned writes| Prep[Readiness and grants]
    Chat -->|authorized rows only| Guide[Local preparation guide]
    Chat -->|explicit download only| Export[Native file bridge]
    Export --> Files[System Files]
```

## Calls

A paused media path requires a fresh membership confirmation after 30 seconds without a verified snapshot. A network timeout alone does not stop live audio. A revoked participant or a mismatched session must not reopen the previous camera. Test on real hardware before promising background behavior.

See [installation and checks](INSTALL.md).
