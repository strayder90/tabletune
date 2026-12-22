# Add a Component

## When to Create a Component

- **Presentational (Dumb)** — Pure UI, no side effects, no Firebase, no Redux. Receives props, renders markup.
- **Container (Smart)** — Connects to Redux, dispatches actions, handles business logic and side effects.

## Where to Place It

| Type                   | Location                        |
|------------------------|---------------------------------|
| Presentational         | `modules/<feature>/components/` |
| Container (page-level) | `modules/<feature>/pages/`      |
| Container (sub-page)   | `modules/<feature>/components/` |

## Process

1. Create the file at the correct location (see table above).
2. Follow component patterns — see `.ai/skills/ui/SKILL.md` for component definition, props interface, hooks rules, event handlers, component bounds, and error boundaries.
3. Follow naming and props conventions — see `.ai/rules/react-rules.md` for component naming, props interface, hook naming, and form patterns.
4. After creating the component, decide whether it has behaviour worth testing using `.ai/rules/testing-rules.md`. If so, write the tests following `.ai/skills/testing/SKILL.md`.
