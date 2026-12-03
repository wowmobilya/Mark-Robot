# Mark Development migration ledger

This archive is for the `mark-development` Git branch and the Supabase development project `ghpcpfqxdpgufvpplwwc`.

Each SQL filename matches one version and name in the hosted branch's `supabase_migrations.schema_migrations` table. The ledger snapshot in `supabase/testing/mark-development-ledger.json` records each source digest, the expected file digest, and the number of standalone transaction statements removed. Supabase runs each migration in its own transaction. SQL bodies and execution order are taken from the branch's recorded statements.

Run `node --test tests/mark-development-migration-ledger.test.mjs` after installing dependencies under `supabase/`. It validates file parity and replays the archive into an isolated PostgreSQL fixture. The fixture simulates Cron, Vault and outbound requests instead of contacting external providers. The hosted development project serves as the read-only source of truth for ledger parity and current health. Its applied migration history stays intact.

The historical archive includes branch-specific recovery SQL and is scoped to development. Before enabling the official Supabase GitHub integration, confirm that the repository is authorized, the existing development branch maps to `mark-development`, and production deployment is off. Native integration settings and branch mapping are separate from the existing GitHub Actions check.

- [Supabase GitHub integration](https://supabase.com/docs/guides/deployment/branching/github-integration#how-migrations-work)
- [Supabase branch configuration API](https://supabase.com/docs/reference/api/v1-update-a-branch-config)
