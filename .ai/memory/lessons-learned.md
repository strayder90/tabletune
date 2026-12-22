# Lessons Learned: Index

Past mistakes, filed by topic in `.ai/memory/lessons/`. **Search, don't read whole files:**

```bash
grep -n -i "<symbol or keyword>" .ai/memory/lessons/<topic>.md   # or the whole lessons/ folder if unsure
```

| Topic file | Covers |
|---|---|
| `.ai/memory/lessons/testing.md` | Mocks, fixtures, assertions, test environment limits |
| `.ai/memory/lessons/ui-layout.md` | MUI, responsive layout, headers, cards, charts, spacing |
| `.ai/memory/lessons/forms-dialogs.md` | React Hook Form, Zod, dialog state, inputs, save buttons |
| `.ai/memory/lessons/data-firestore.md` | Services, queries, caching, migrations, loading states |
| `.ai/memory/lessons/permissions-routing.md` | Roles, security rules, guards, URL shapes, navigation |
| `.ai/memory/lessons/floor-editor.md` | Konva, canvas, table shapes, floor maps |
| `.ai/memory/lessons/docs-process.md` | Documentation accuracy, sweeps, agent work, reviews |
| `.ai/memory/lessons/tooling.md` | TypeScript, ESLint, Vite, Docker, MCP, RTK, OpenCode |

## When to look

- Before changing an area you don't know well, or when a bug looks familiar: one search in the matching topic.
- Skip it for small, obvious changes.

## Adding a lesson

Only when it is new, would have prevented a real mistake, and isn't already clear from the code, a rule or a skill. Search
first. Add one line to the top of the matching topic file:

`- **<what to do or avoid> (YYYY-MM-DD):** <why, in one or two sentences, with the file or symbol>`

If a lesson keeps coming up, move it into the matching rule or skill and delete it here.
