# Dependency Maintenance Skill

> Context7-backed dependency audit, upgrade analysis, architecture review, and CI/CD analysis.
> Use this skill **every time** packages/dependencies are being evaluated, updated, or audited.

## When to Use

Activate this skill when:
- Updating or upgrading any npm dependency
- Auditing the project's dependency health
- Reviewing CI/CD pipeline configuration
- Evaluating architecture decisions related to the tech stack
- Checking compatibility between major versions of dependencies
- Performing general project maintenance

## Core Rules

1. **Context7 MCP is the ONLY source of truth** — always resolve library IDs and query docs before making any recommendation about library behavior, API changes, or best practices.
2. **Never guess API behavior** — if Context7 can't confirm it, flag it as requiring manual verification.
3. **Verify with official documentation** before making recommendations.
4. **Flag outdated/risky packages with evidence** — include links to migration guides or changelogs when possible.
5. **Prefer modern best practices** over legacy patterns.
6. **Document all findings** — every audit or upgrade must produce a written record.

---

## Mode 1: Full Project Audit

Use this for a comprehensive health check of the project.

### Tasks

1. **Audit all dependencies** — check every package in `package.json` (both `dependencies` and `devDependencies`):
   - React / React DOM
   - Vite + plugin-react
   - TypeScript
   - Firebase
   - Redux Toolkit / React-Redux
   - TanStack Query + query-firebase
   - ESLint + ecosystem (typescript-eslint, plugins)
   - Vitest + testing libraries
   - MUI + Emotion
   - Zod + React Hook Form
   - All other packages

2. **Detect version mismatches** and incompatibilities:
   - Cross-check peer dependency requirements
   - Verify TypeScript version compatibility with frameworks
   - Confirm Vite plugin compatibility with Vite version

3. **Identify deprecated or risky packages**:
   - Packages no longer maintained
   - Packages with known security issues
   - Packages with major breaking changes in newer versions

4. **Review project structure and architecture** (see Mode 3 for details)

5. **Review CI/CD pipeline** (see Mode 4 for details)

6. **Suggest Firebase best practices** (Firestore rules, structure, scaling)

7. **Suggest Vite + React performance improvements**:
   - Code splitting opportunities
   - Bundle analysis
   - Tree-shaking configuration

8. **Identify technical debt** and prioritize fixes

### Output Format

```
## Dependency Audit — <date>

### Critical Issues (blocking)
- ...

### High Priority Improvements
- ...

### Medium Improvements
- ...

### Optional Optimizations
- ...

### Exact Recommended Changes
- With reasoning from Context7 docs
```

---

## Mode 2: Dependency Upgrade Analysis

Use this when planning a specific set of upgrades.

### Tasks

1. **Check compatibility** of all major dependencies being upgraded:
   - React
   - Vite
   - TypeScript
   - Firebase
   - Redux Toolkit
   - TanStack Query
   - Vitest
   - ESLint ecosystem

2. **For each upgrade candidate**:
   - Resolve the library ID via Context7
   - Query docs for version-specific API changes
   - Review the official changelog / migration guide
   - Verify peer dependency compatibility with other packages in the project

3. **Flag peer dependency conflicts** by cross-referencing package peer requirements

4. **Explain breaking changes clearly** with documentation evidence

### Rules

- Only recommend versions confirmed by official Context7 documentation
- Do NOT suggest upgrades that are not stable or compatible
- If a version isn't confirmed by Context7, mark as "requires manual verification"
- For major version bumps, always check for migration guides

### Output Format

```
## Upgrade Analysis — <date>

### Safe Upgrades
| Package | From | To | Reason |

### Risky Upgrades
| Package | From | To | Risk | Evidence |

### Blocked Upgrades
| Package | From | To | Reason |

### Recommended Final Version Set
- Locked versions with compatibility matrix
```

---

## Mode 3: Architecture Review

Use this when reviewing the project's React + Firebase architecture.

### Tasks

1. **Folder structure assessment**:
   - Is the module-per-feature pattern being followed?
   - Are imports respecting module boundaries?
   - Is the component/hook/service/utils separation clear?

2. **State management review**:
   - Redux Toolkit usage — is it used for global/client state only (not server state)?
   - TanStack Query usage — is it handling all Firestore/server data?
   - Are query keys hierarchical and consistent for cache invalidation?
   - Is the Redux store structure scalable for multi-role system (admin, manager, waiter)?

3. **Firebase Firestore design**:
   - Document and collection structure
   - Security rules implications
   - Scaling considerations (indexes, query limits)

4. **Form handling patterns**:
   - React Hook Form + Zod validation flow
   - Error handling consistency
   - Reusability of form components

5. **Reusability assessment**:
   - Shared UI components
   - Custom hooks extraction opportunities
   - Duplication detection

6. **Separation of concerns**:
   - Are Firebase imports isolated in the service layer?
   - Are API calls separated from UI components?
   - Is business logic extracted from components?

7. **Scalability for multi-role system**:
   - Permission/authorization architecture
   - Route protection patterns
   - Role-based UI rendering

### Rules

- Validate every pattern against official React + Firebase documentation via Context7
- Do NOT assume best practices — verify them
- Suggest concrete refactors with code examples

### Output Format

```
## Architecture Review — <date>

### Architectural Problems
- ...

### Improved Structure Proposal
- ...

### Migration Steps
- Step-by-step refactoring plan
```

---

## Mode 4: CI/CD Pipeline Analysis

Use this when reviewing or fixing CI/CD configuration.

### Tasks

1. **Workflow correctness**:
   - Validate GitHub Actions YAML syntax and logic
   - Verify `npm ci` vs `npm install` usage (should use `npm ci` for deterministic builds)
   - Check lockfile consistency rules

2. **Node version compatibility**:
   - Is the Node version in CI aligned with the project's `.nvmrc` or `engines` field?
   - Is the version compatible with all dependencies?

3. **Build reproducibility**:
   - Are builds deterministic across Docker, local, and CI environments?
   - Are there environment-specific differences?

4. **Caching strategy**:
   - Is `actions/cache` or `actions/setup-node` caching being used effectively?
   - Is `package-lock.json` included in cache key?

5. **Security best practices**:
   - Are secrets handled properly?
   - Are permissions scoped minimally?

### Rules

- Verify behavior using official npm and GitHub Actions documentation via Context7
- Do NOT guess CI behavior
- Ensure deterministic builds across all environments

### Output Format

```
## CI/CD Analysis — <date>

### Root Cause Analysis
- ...

### Exact Fixes
- File: `.github/workflows/...`
- Change: ...
- Explanation: ...

### Recommendations
- ...
```

---

## Mode 5: CONTEXT7_LIBRARY.md Sync

Use this when dependencies are modified in `package.json`.

### Tasks

1. Read the current `CONTEXT7_LIBRARY.md`
2. Cross-reference with `package.json` (both `dependencies` and `devDependencies`)
3. Identify any packages missing from the table
4. Use Context7 MCP to resolve library IDs for new packages
5. Update version numbers for existing entries
6. Mark any packages that cannot be resolved as "Unmapped"
7. Write the updated file

### Rules

- Keep the table sorted logically (core framework → build tools → state → UI → testing → linting)
- Use the actual installed version from `node_modules/package.json` when available, otherwise the semver range from `package.json`
- Group related packages (e.g., `@mui/material` with `@mui/icons-material`)
