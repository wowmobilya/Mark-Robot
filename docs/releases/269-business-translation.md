# Release 269 — company terminology and meaningful translation

## Outcome

Both applications share company-specific terminology controls. The company app exposes them in Language settings; founder administration exposes the same controls for the explicitly selected company. Supported interface and target languages are Arabic, English, Turkish, French and Russian.

Seven profiles cover general business, furniture hardware, sofa manufacturing, kitchens, furniture retail, bedroom manufacturing and a custom industry. A company can maintain its own glossary and protected names. The deterministic resolver applies protected literals, the company's glossary and then the chosen industry vocabulary. Unknown or ambiguous terms remain editable. Manual translations, including intentionally empty fields, remain pinned.

The category editor can fill missing or generated translations as the source changes. Optional online suggestions are restricted to an eligible category name and one to four target language keys. Existing company permissions, opt-in, provider availability, quotas and current settings revision apply. Product, gallery and material descriptions receive only local exact glossary matches; their source records remain unchanged. This release does not send arbitrary business records, customer details or private company dictionaries to the provider.

The industry icon catalog adds hinges, handles, drawer slides, connectors, fabric, foam, cabinets, worktops and wardrobes. The existing Mark face and brand identity are retained. The established `dresser` category keeps its stable ID while its default label is consistently a console table; saved company labels are preserved.

## Authorization and consistency

Company actions derive tenant scope from the verified session and require settings editing rights. Founder actions use an explicit active company. The browser verifies current local authorization after a token refresh and before transport. Revision changes trigger revalidation of generated labels while preserving manual input. A concurrent manual source-language change is not overwritten by an older editor.

The server stores revisioned settings in the private `wow_labels` schema. Service functions have no browser-role execution grant. Request identities bind the tenant, actor, session, settings revision and payload. Paid request limits are ten per actor and twenty per company per UTC day, with a two-second actor cooldown. Short-lived provider receipts use AES-GCM; the source text and provider response are not stored in plaintext request logs. Configuration changes invalidate prior encrypted receipts.

## Verification and publication record

The complete local Node/PostgreSQL gate passed 1,917 checks before the final UI review fixes. The first final-review correction passed 105 Chromium/Node checks and nine actual Playwright WebKit checks. The second focused correction passed 27 Chromium/Node checks and ten actual WebKit checks. Independent re-review at `75ee463` closed all three findings, including a two-context policy change during Save that now produces zero stale writes. Final publication uses the resulting reviewed source tree and the required GitHub Actions gates.

No real customer record or paid translation request was used in development tests. Provider configuration is reported honestly; it does not establish successful live provider delivery. Exact dialect quality and universal terminology accuracy are not claimed.

Release 268 was merged through PR64 with source tree `ac560c26e9846e780bf12236f11795f7aad61923`. Release 270's visual workflow engine is developed separately.

## Backend deployment

The private label migration was applied successfully. Production wow-cloud v26 is ACTIVE with bundle `7bde54907a73e83970d6e10b33a25c453f19f4fbf1aa7b6477cf270e5bcb1f40`. All 46 exported executable source files match this checkout byte for byte. The non-executable invoice-font license is omitted by the deployment export, as in the prior release. Encrypted receipt expiry is scheduled every five minutes. The final integrated browser/cache checks passed 32/32; source verification covered 228 assets and 158 scripts.
