# Branch protection (SEC-017) — owner action

CI is in-repo: `.github/workflows/ci.yml` runs `npm test` and `npm run build` on `push`/`pull_request` to `main`.

Enabling **branch protection** on GitHub usually requires org/owner UI permissions and is often **not** available via fine-grained Tokens / Actions API. Treat this as **Externally managed**.

## Recommended settings (GitHub → Settings → Branches → Add rule for `main`)

1. Require a pull request before merging.
2. Require status checks to pass: **CI / test-and-build** (exact name may vary once the workflow has run).
3. Require branches to be up to date before merging (optional but preferred).
4. Do **not** allow force pushes or deletions on `main`.
5. Optionally restrict who can push to `main` to owners only.

## Verify CI without protection

Even before protection is enabled, every PR and every push to `main` runs the workflow. Open the Actions tab after merge to confirm green.

## If the API cannot enable protection

Documented here so the register can mark SEC-017 as **Fixed (CI) / Externally managed (protection)** without leaving an Accepted residual for code.
