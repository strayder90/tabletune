# Git Workflow

## Purpose

This page records the branch and release conventions observable in the repository. It is written for contributors choosing a base branch and for reviewers checking release triggers.

## Overview

Only conventions visible in source are documented here. The CI workflow triggers on pushes to `develop`, and the deployment job creates `release-*` git tags. Broader branching, naming, and merge-policy rules are not encoded in the repository.

| Observable convention | Evidence |
|---|---|
| `develop` is the integration branch | CI `push` trigger |
| `release-*` tag format | CI tagging step |
| Manual environment selection | `workflow_dispatch` |

## Architecture

The GitHub Actions workflow runs on `ubuntu-latest` with Node 20 and deploys Firebase Hosting. It reads the branch name from the push event and writes a tag during deployment. No other branch automation was found in `.github/`.

## Implementation Details

- `.github/workflows/firebase-hosting-merge.yml` triggers on `push` to `develop` and `workflow_dispatch`.
- Push events deploy to the `staging` hosting target; manual dispatch can select `staging` or `production`.
- The workflow creates a `release-*` tag as part of the deploy job.
- No `CODEOWNERS`, pull-request template, or branch-protection configuration was observed in the repository root.

## Source Code References

- `.github/workflows/firebase-hosting-merge.yml`
- `firebase.json`
- `.firebaserc`

## Dependencies and Relationships

Branch conventions connect to [Deployment Process](../../../codebase/10-deployment-and-operations/deployment-process.md) and [Build and Release](../../../codebase/10-deployment-and-operations/build-and-release.md). External reference is [AGENTS.md](../../../../AGENTS.md).

## Important Considerations

- Branch naming rules, commit-message format, and merge strategy are UNKNOWN: no repository file encodes them.
- Pull-request requirements are UNKNOWN; no PR template or protection rule was found.
- Treat `develop` as the deployment integration branch based on the observable CI trigger.
- Do not infer a GitFlow or trunk-based policy beyond what the workflow shows.

## Related Documentation

- [Deployment Process](../../../codebase/10-deployment-and-operations/deployment-process.md)
- [Code Review Guidelines](code-review-guidelines.md)
- [AGENTS.md](../../../../AGENTS.md)

## Documentation Status

> **Status:** UNKNOWN
> **Scope covered:** Only observable CI branch and tag conventions; policy beyond that is UNKNOWN.
> **Verified against:** `.github/workflows/firebase-hosting-merge.yml`
> **Not covered / gaps:** Branch naming, commit format, PR policy, and merge strategy are UNKNOWN (no repo evidence found).
