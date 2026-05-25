# Add a Component

## Presentational (Dumb) Component

Pure UI, no side effects, no Firebase, no Redux directly. Receives props, renders markup.

```tsx
interface UserAvatarProps {
    src: string;
    alt: string;
    size?: 'small' | 'medium' | 'large';
}

function UserAvatar({src, alt, size = 'medium'}: UserAvatarProps) {
    return <Avatar src={src} alt={alt} className={`avatar--${size}`} />;
}

export default UserAvatar;
```

**Place in**: `modules/<feature>/components/`

## Container (Smart) Component

Connects to Redux, dispatches actions, handles business logic.

```tsx
function LoginPage() {
    const dispatch = useAppDispatch();
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    // ... event handlers, side effects

    return (
        <form onSubmit={handleSubmit(onSubmit)}>
            {/* UI elements */}
        </form>
    );
}

export default LoginPage;
```

**Place in**: `modules/<feature>/pages/` or `modules/<feature>/components/` (top-level).

## Component Rules

- Use function declarations, not arrow functions.
- Never use `React.FC`.
- Define props as `<ComponentName>Props` interface.
- Provide defaults via destructuring, not `defaultProps`.
- Max 300 lines per file.
- Max 3 levels of JSX nesting before extracting a subcomponent.
