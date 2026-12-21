# Portfolio verification

- Next.js filters test diagnostics during builds. Before reporting that tests type-check, run `npx --no-install next typegen && npx --no-install tsc --noEmit` so a fresh checkout has the generated image declarations.
- Report `qlty smells --all` and `qlty check --all --no-fix` separately. A clean complexity scan can still leave dependency alerts in the lockfile. Identify any plugins that failed to run.
