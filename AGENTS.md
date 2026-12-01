# Mark Robot project instructions

## Persistent owner preference: one Mark identity and voice

The owner explicitly requires the same Mark face, company branding, voice identity and Syrian Arabic speaking style across the company app, founder administration and future additions. Do not ask the owner to restate this preference.

- Read `mark-voice-profile.js` and `docs/mark-voice-contract.md` before changing speech or generating new Mark recordings. The committed profile is the authoritative voice configuration.
- Reuse the original voice identity and generation settings. Do not select a different voice, silently fall back to browser speech, imitate another speaker, shift pitch or change accent per feature.
- Use the shared Syrian number/unit/currency formatter for semantic numeric fields. Preserve exact business values and identifiers.
- Use the common bounded loudness pipeline. Respect mute, the user's chosen volume and playback controls. A louder result must retain headroom and the original timing/pitch.
- Use Mark's existing face geometry. `assets/mark-face.svg` is the same face without its app-icon background; use it for frameless assistant surfaces.
- Guide beginners with short, friendly, actionable explanations. Keep real permissions, provider availability and failures clear; preserve their drafts.
- Each new recording needs an exact script, original-provider metadata, byte hash, decoder/playback checks and an auditory review record. Do not claim a perfect Syrian accent based on a label or a successful decode.

The owner authorizes ongoing development and publication in this task. These instructions do not grant access to unrelated accounts, secrets, customer communications or services. Honor the session's actual authorization and normal deployment checks.

## Required release notes

For every user-visible web or Android release, publish localized What’s New entries describing the changes actually delivered for each affected surface in the same release. Synchronize the main shell version, update indicator, notes registration, script URL and service-worker cache. For an admin-only release update the admin surface and its notes as well. Run tests/release-notes.test.cjs before publishing, including direct releases. Do not require the owner to ask.
