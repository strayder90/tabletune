---
name: syncing-docs-to-diff
description: Bring documentation in line with a code change. Use after any change to code, config, Firestore schema, rules, indexes, dependencies or tests that alter behaviour, before reporting the work complete; also for stale docs or docs drift.
---

# Syncing docs to a diff

Docs that describe what changed are updated in the same task. Work is not complete until this returns `CLEARED`. For most
small changes that takes a minute: often no doc describes the detail that changed, and saying so is a valid result.

## Steps

1. **List the changes:** `git status --short`, `git diff`, `git diff --cached`, and untracked files.
2. **Pull out searchable facts** from the diff: component, hook, service, field, route, constant, label, permission.
3. **Search for them,** instead of reading docs whole:
   `docs/pages`, `docs/architecture`, `docs/stack`, `docs/security`, `docs/features`, `docs/codebase`, `.ai`, `CLAUDE.md`,
   `AGENTS.md`. Skip `docs/archive`.
4. **Fix what is now wrong** and add what a user or developer would need. Check every sentence against source. If source and
   an old doc disagree, source wins.
5. **Check:** links and referenced paths exist, no secrets, `npm run docs:drift` passes, no source file was changed.
6. **Report** as below.

## Who owns what

| Change | Home |
|---|---|
| Behaviour of a page or feature | `docs/pages/<feature>.md` |
| Cross-page UI (error handling, page shell, dashboard cards) | `docs/features/` |
| Collection, field, relationship | `docs/architecture/firestore-data-model.md` |
| Service signature, index, migration script | `docs/codebase/04-backend/`, `docs/codebase/05-data-model/` |
| Role, permission, rule | `docs/pages/permissions.md`, `.ai/architecture/permissions-matrix.md`, `docs/security/` |
| Route or guard | `docs/stack/routing.md`, `docs/stack/auth-flow.md`, route table in `docs/index.md` |
| CI, hosting, build, operations | `docs/pages/deployment.md`, `docs/codebase/02-infrastructure/`, `docs/codebase/10-deployment-and-operations/` |
| Testing commands or setup | `docs/guides/test-commands.md`, `docs/pages/testing.md` |
| Library version | `CONTEXT7_LIBRARY.md`, the stack list in `AGENTS.md` |
| Convention that future code must follow | the matching `.ai/skills` or `.ai/rules` file |
| New page doc | add it to `docs/index.md` |

## Writing

- One home per fact. Elsewhere, link to it.
- Describe the present. No dated changelog lines, "last verified" notes or phase numbers: git has the history. Remove such
  lines from a section when you edit it.
- Edit the existing section and delete what is no longer true, rather than adding below it.
- Nothing to change is a result: say what you searched for. Don't touch a doc only to show activity.
- Don't defer to a follow-up. If you can't verify something, write `UNKNOWN` and what you checked.

## Report

```
Changed: <files or areas>
Searched: <terms>
Docs: <path> updated | already correct | none describes this
Checks: links, paths, secrets, docs:drift, no source changed
Open: <gaps, or none>
Verdict: CLEARED | BLOCKED (<why>)
```
