# Lessons: Type Safety in Tests & Documentation

## 1. `as const` on Union-Type Mock Data

When mocking data with union-typed fields (e.g. `EventStatus = 'draft' | 'confirmed' | 'completed' | 'cancelled'`), always add `as const` to the literal value:

```typescript
// ❌ status inferred as string → type error
status: 'confirmed',

// ✅ status inferred as literal union member
status: 'confirmed' as const,
```

This applies to ALL test mock objects that use union-typed fields. Check mock data whenever:
- A union type changes (e.g. status enum values)
- New union types are added to the Firestore model

## 2. Konva Stage Ref in Tests

When creating mock `stageRef` for FloorCanvas tests, the mock must satisfy `React.RefObject<Konva.Stage | null>`. Use `as unknown as Konva.Stage` on the `current` property:

```typescript
function createStageRef(): React.RefObject<Konva.Stage | null> {
    return {
        current: {
            draggable: vi.fn(),
            getPointerPosition: () => ({x: 100, y: 200}),
            width: vi.fn(),
            height: vi.fn(),
            x: vi.fn(),
            y: vi.fn(),
        } as unknown as Konva.Stage,
    };
}
```

Import `import type Konva from 'konva'` for the type reference.

## 3. JSX Comments in Documentation Code Blocks

In markdown files, JSX-style comments inside TSX/JSX fenced code blocks must use exact syntax:

```markdown
<!-- ✅ Correct -->
{/* single-line comment */}

<!-- ❌ Wrong -- spaces inside comment markers break IDE parsing -->
{/ * comment with spaces * /}
```

Multi-line JSX comments in code blocks should also use standard `{/* ... */}` syntax without breaking across lines in a way that introduces whitespace inside the delimiters.
