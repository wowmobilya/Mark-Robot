# Mark Robot project instructions

## Persistent owner preference: one Mark identity and voice

The owner explicitly requires the same Mark face, company branding, voice identity and Syrian Arabic speaking style across the company app, founder administration and future additions. Do not ask the owner to restate this preference.

- Read `mark-voice-profile.js` and `docs/mark-voice-contract.md` before changing speech or generating new Mark recordings. The committed profile is the authoritative voice configuration.
- Reuse the original voice identity and generation settings. Do not select a different voice, silently fall back to browser speech, imitate another speaker, shift pitch or change accent per feature.
- Use the shared Syrian number/unit/currency formatter for semantic numeric fields. Preserve exact business values and identifiers.
- Use the common bounded loudness pipeline. Respect mute, the user's chosen volume and playback controls. A louder result must retain headroom and the original timing/pitch.
- Use Mark's existing face geometry. `assets/mark-face.svg` is the same face without its app-icon background; use it for frameless assistant surfaces.
- Show selection with a full icon tile or a clear surface tint. Avoid single coloured edge stripes or underlines as the primary selected-state treatment. Keep functional timeline and progress indicators distinct.
- Guide beginners with short, friendly, actionable explanations. Keep real permissions, provider availability and failures clear; preserve their drafts.
- Each new recording needs an exact script, original-provider metadata, byte hash, decoder/playback checks and an auditory review record. Do not claim a perfect Syrian accent based on a label or a successful decode.

The owner authorizes ongoing development and publication in this task. These instructions do not grant access to unrelated accounts, secrets, customer communications or services. Honor the session's actual authorization and normal deployment checks.

## Required release notes

For every user-visible web or Android release, publish localized What’s New entries describing the changes actually delivered for each affected surface in the same release. Synchronize the main shell version, update indicator, notes registration, script URL and service-worker cache. For an admin-only release update the admin surface and its notes as well. Run tests/release-notes.test.cjs before publishing, including direct releases. Do not require the owner to ask.

Author notes in `release-notes.js`. After updating the running release in the HTML, run `node scripts/build-release-notes.mjs` to refresh the current-release browser file before verifying and publishing.


## Permanent project locations and handoff

The owner's active editable projects on the workshop Windows computer are immediately maintained at these paths:

- Main app, web interface, company and admin web pages, services and Designer: D:\Mark-Robot
- Android administration app: D:\Mark-Robot-Admin
- Local source backup and verified APKs: D:\Mark-Robot-Backup

Whenever any agent changes either project, integrate the verified change back into the corresponding existing editable source directory as part of that same task. Include new source, build scripts, migrations, assets, tests, release metadata and any applicable signed packages. Preserve concurrent and unpublished work. A temporary checkout, GitHub commit or APK alone does not complete delivery. Run tools/Sync-MarkProjects.ps1 from the main project after integration, and verify its result. Use -Fetch to incorporate upstream fast-forward updates. For native releases, verify the editable Android source version and the published APK hash. If this computer or a directory is unavailable, report which copy remains pending and resume when available. Keep existing signing material and private backup data local. This is an engineering delivery rule, applicable across agents and future tasks.

## Flutter development standard

For new mobile screens in Mark Robot and Mark Robot Admin, use stable Flutter and Dart with sound null safety and Material 3. Work from the SDK and dependency lockfiles validated for the project. Preserve Mark branding, Arabic RTL, accessibility, responsive layouts and existing user sessions. Integrate each screen through a real navigation entry in its host and verify it on the supported target. Keep Android system services and existing web tools available while screens are migrated incrementally. Run formatting, static analysis, focused tests and a build before describing a Flutter feature as shipped. Record the SDK version used. Do not describe unchanged Java, JavaScript, or an uncompiled Dart prototype as a Flutter release.

## Permanent folder organization

Keep source grouped by product and feature for every future change. Put shared components in the existing shared area only when used across features. In Flutter targets, group UI, state and platform integration under the feature that owns them, and keep tests easy to find. Use dedicated folders for native source, web, backend, tests, tools, release artifacts and documentation. Keep entry points and build paths valid when moving files. Update PROJECT-MAP.md when a feature, authoritative path or build entry point changes. Add new editable files to the corresponding project before the backup sync.

## Shared motion for future features

For every new screen, card, window, menu or visible command, integrate with the existing ui-motion.css and WFNavigationMotion lifecycle. Use the pinned local Motion distribution for scripted transitions. Preserve immediate input and focus, RTL, reduced motion and interrupted navigation. Mark direct custom page cards with data-mark-motion="card" when they use the shared entrance. Keep per-component effects scoped and avoid stacking entrance animations on the same element. Document a new library's version, license and offline delivery and verify its actual UI entry point. Exercise rapid open, close, back and reopen on a touch viewport before release.
