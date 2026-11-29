# One persistent Mark voice

The owner asked that future features use one voice and a consistent Syrian Arabic speaking style automatically. `mark-voice-profile.js` is the shared, versioned application setting. Both shells load it before speech modules. It contains no credential or private voice sample.

The recording loader validates and snapshots this profile at runtime. Greeting, administration and guidance provenance must match its selected identity before a clip can play. Missing or malformed profile data leaves written guidance available without choosing another voice. Catalog and audio byte hashes remain separately pinned, so changing configuration never authorizes altered recording bytes by itself.

## Generation

Use the original **Mark - Natural Conversations** library voice with **Eleven v3**, Arabic language, stability 0.5 and no voice effect. The exact routing values are in the profile. The provider currently exposes an Arabic language option and a generic voice accent classification; it does not expose a verified Syrian dialect switch for this voice. Syrian wording and contextual pronunciation therefore come from the shared lexicon and reviewed scripts. Generation success alone does not establish accent quality.

The original Arabic greeting remains the identity reference, pinned by SHA-256 in the profile. Keep original generated MP3 bytes. Add new files to a committed catalog with exact script, generation provenance, hash and duration; validate both catalog and audio at playback. Never reuse an arbitrary user-supplied URL as a Mark recording.

## Contextual pronunciation

The Syrian formatter distinguishes a standalone number from a counted quantity, monetary amount or technical identifier. For the Damascus-area convention used in this project, 13 alone and 13 before a counted noun have distinct forms. The normalizer's tests and terminology research document the exact spellings. Keep barcode/model IDs as identifiers; do not infer a price or count merely because a string contains digits. Do not round away a meaningful fraction. Spoken zero may omit meaningless trailing zeroes while stored values remain exact.

## Playback

`voice-loudness.js` owns bounded in-memory processing. The shared target is -13 LUFS, at most +4.5 dB gain and -1.2 dB estimated true-peak ceiling. Highly dynamic recordings may finish below the target because headroom takes priority. This processing does not rewrite source files, change pitch or replace the voice. Apply the user's mute and volume after normalization. Only begin playback following an appropriate user gesture; stop private speech on scope/session changes.

If an exact original recording or the authorized runtime provider is unavailable, show the written explanation. Do not silently substitute a device voice or local approximation. Existing user-requested speed controls may preserve pitch; the default remains normal speed.

## Future development checklist

Read the profile, reuse the common formatter and playback pipeline, generate only the needed reviewed script, pin the output, and add a meaningful regression for the actual new behavior. Listen to generated pronunciation before marking it acoustically approved. Changes to the voice identity, dialect policy or processing target require a deliberate change to this one profile and its evidence, not per-feature settings.
