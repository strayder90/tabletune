import {beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {BrowserRouter, useNavigate} from 'react-router-dom';
import {ThemeProvider} from '@utils/mui';
import {LoginForm} from '@modules/authorization/components/lazyLoginForm';
import AuthorizationPage from '@modules/authorization/pages/AuthorizationPage';
import {selectIsAuthenticated, selectAuthInitialized, selectUser} from '@redux/authentication/authenticationSelectors';
import {selectVenue} from '@redux/venue/VenueSlice';
import type {GateReturn} from '@modules/authorization/__tests__/types';
import type {Venue} from '@/types/firestore';

const mockUseLoginForm = vi.hoisted(() => vi.fn());
const mockUseLoginActions = vi.hoisted(() => vi.fn());
const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseOnboardingGate = vi.hoisted(() => vi.fn());
const mockUseUser = vi.hoisted(() => vi.fn());
const mockDispatch = vi.hoisted(() => vi.fn());
const lastVisit = vi.hoisted(() => ({wasSignedIn: false}));

vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNavigate: vi.fn(),
}));

const mockNavigate = vi.fn();

vi.mock('@redux/authentication/signInHint', () => ({
    get wasSignedIn() { return lastVisit.wasSignedIn; },
}));

vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
    useAppDispatch: () => mockDispatch,
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectIsAuthenticated: vi.fn(() => false),
    selectAuthInitialized: vi.fn(() => false),
    selectUser: vi.fn(() => null),
}));

vi.mock('@modules/authorization/hooks/useOnboardingGate', () => ({
    useOnboardingGate: mockUseOnboardingGate,
}));

vi.mock('@modules/authorization/hooks/useLoginActions', () => ({
    useLoginActions: mockUseLoginActions,
}));

vi.mock('@modules/authorization/hooks/useLoginForm', () => ({
    useLoginForm: mockUseLoginForm,
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: mockUseUser,
}));

function createMockForm(overrides?: Partial<{
    errors: Record<string, {type: string; message: string}>;
    isSubmitting: boolean;
}>) {
    const errors = overrides?.errors ?? {};
    const isSubmitting = overrides?.isSubmitting ?? false;

    return {
        register: vi.fn(),
        handleSubmit: vi.fn((fn: (data: Record<string, unknown>) => Promise<void>) => {
            return (e?: {preventDefault: () => void}) => {
                e?.preventDefault?.();

                return fn({} as Record<string, unknown>);
            };
        }),

        formState: {errors, isSubmitting},
        setError: vi.fn(),
    };
}

const defaultActions = {
    submitLogin: vi.fn(),
    serverError: null,
};

const createPage = () => (
    <ThemeProvider>
        <BrowserRouter>
            <AuthorizationPage/>
        </BrowserRouter>
    </ThemeProvider>
);

const renderPage = () => render(createPage());

// useAppSelector receives selector functions — dispatch on identity so each
// mocked selector module controls its own value. authInitialized defaults to
// false (uninitialized) unless a test opts in — the redirect effect must not
// fire before auth state resolves.
function mockSelectors(options: {
    isAuthenticated: boolean;
    authInitialized?: boolean;
    user?: {uid: string} | null;
}): void {
    mockUseAppSelector.mockImplementation((selector: (state: unknown) => unknown): unknown => {
        if (selector === selectIsAuthenticated) return options.isAuthenticated;
        if (selector === selectAuthInitialized) return options.authInitialized ?? false;
        if (selector === selectUser) return options.user ?? null;

        return false;
    });
}

function gateDefaults(overrides?: Partial<GateReturn>): GateReturn {
    return {
        hasVenues: false,
        venues: [] as Venue[],
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
        ...overrides,
    };
}

function makeVenue(id: string, name: string): Venue {
    return {
        id,
        organizationId: 'org-1',
        name,
        type: 'nightclub',
        address: '1 Main St',
        ownerId: 'owner-1',
        active: true,
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
    };
}

describe('AuthorizationPage', () => {
    // As at the start of the app, so the form is there at once.
    beforeAll(() => LoginForm.preload());

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseLoginForm.mockReturnValue(createMockForm());
        mockUseLoginActions.mockReturnValue(defaultActions);
        mockUseAppSelector.mockReturnValue(false);
        mockUseOnboardingGate.mockReturnValue(gateDefaults());
        // Default: resolved non-staff profile → owner venue-gate flow (unchanged).
        mockUseUser.mockReturnValue({data: null});
        vi.mocked(useNavigate).mockReturnValue(mockNavigate);
        mockNavigate.mockClear();
    });

    test('renders email and password fields and submit button', () => {
        renderPage();

        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /log in/i})).toBeInTheDocument();
        expect(screen.getByRole('link', {name: 'Forgot password?'})).toHaveAttribute('href', '/?forgot=1');
    });

    test.each([true, false])('direct recovery is reachable even with another session (signed in %s)', async isAuthenticated => {
        mockSelectors({authInitialized: true, isAuthenticated});
        window.history.replaceState(null, '', '/?forgot=1');
        try {
            renderPage();
            expect(await screen.findByRole('button', {name: 'Send reset link'})).toBeEnabled();
            expect(mockNavigate).not.toHaveBeenCalled();
            expect(screen.queryByLabelText(/^password/i)).toBeNull();
        } finally {
            window.history.replaceState(null, '', '/');
        }
    });

    test('shows validation errors from form state', () => {
        mockUseLoginForm.mockReturnValue(
            createMockForm({
                errors: {
                    email: {type: 'manual', message: 'Invalid email address'},
                    password: {type: 'manual', message: 'Password must be at least 8 characters'},
                },
            })
        );

        renderPage();

        expect(screen.getByText('Invalid email address')).toBeInTheDocument();
        expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    });

    test('toggles password visibility', () => {
        renderPage();

        const passwordInput = screen.getByLabelText(/^password/i);
        expect(passwordInput).toHaveAttribute('type', 'password');

        fireEvent.click(screen.getByRole('button', {name: /show password/i}));

        expect(passwordInput).toHaveAttribute('type', 'text');
    });

    test('disables submit button while submitting', () => {
        mockUseLoginForm.mockReturnValue(createMockForm({isSubmitting: true}));

        renderPage();

        expect(screen.getByRole('button', {name: /log in/i})).toBeDisabled();
    });

    test('displays server error alert when present', () => {
        mockUseLoginActions.mockReturnValue({
            submitLogin: vi.fn(),
            serverError: {code: 'auth/wrong-password'},
        });

        renderPage();

        expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password.');
    });

    test('already-authenticated user shows spinner and redirects', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: true, venues: [makeVenue('v1', 'Venue One')]})
        );
        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByLabelText('Loading')).toBeInTheDocument();
        expect(mockDispatch).toHaveBeenCalledWith(selectVenue('v1'));
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard', {replace: true});
    });

    test('authenticated user with incomplete onboarding is redirected to /onboarding', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false}));

        renderPage();

        expect(mockNavigate).toHaveBeenCalledWith('/onboarding', {replace: true});
    });

    test('authenticated user with completed onboarding is redirected to /venues', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: true, venues: [makeVenue('v1', 'Venue One'), makeVenue('v2', 'Venue Two')]})
        );

        renderPage();

        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });

    test('single venue authenticated user is redirected to /dashboard with venue auto-selected', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: true, venues: [makeVenue('v1', 'Solo Venue')]})
        );

        renderPage();

        expect(mockDispatch).toHaveBeenCalledWith(selectVenue('v1'));
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard', {replace: true});
    });

    test('authenticated user with venues but unresolved list shows spinner until navigation', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: true, venues: undefined, isLoading: true})
        );

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByLabelText('Loading')).toBeInTheDocument();
        expect(screen.queryByLabelText(/email address/i)).not.toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockDispatch).not.toHaveBeenCalled();
    });

    test('unauthenticated user is never redirected', () => {
        mockSelectors({isAuthenticated: false});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

        renderPage();

        expect(mockNavigate).not.toHaveBeenCalled();
    });

    // authInitialized gate pin: the redirect effect must not fire until Firebase
    // auth state has resolved — isAuthenticated alone is not enough.
    test('authenticated user with authInitialized false is never redirected', () => {
        mockSelectors({isAuthenticated: true, authInitialized: false});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: true}));

        renderPage();

        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('somebody who was signed in does not see the form while Firebase checks, and a guest does not wait for it', () => {
        mockSelectors({isAuthenticated: false, authInitialized: false});
        lastVisit.wasSignedIn = true;
        const {unmount} = renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /log in/i})).not.toBeInTheDocument();
        unmount();

        lastVisit.wasSignedIn = false;
        renderPage();
        expect(screen.getByRole('button', {name: /log in/i})).toBeInTheDocument();
    });

    test('the form comes back once Firebase says that the login has ended', () => {
        mockSelectors({isAuthenticated: false, authInitialized: true});
        lastVisit.wasSignedIn = true;
        renderPage();
        lastVisit.wasSignedIn = false;

        expect(screen.getByRole('button', {name: /log in/i})).toBeInTheDocument();
    });

    test('form submission with empty fields does not call submitLogin', () => {
        renderPage();
        fireEvent.click(screen.getByRole('button', {name: /log in/i}));
        expect(defaultActions.submitLogin).not.toHaveBeenCalled();
    });

    test('sets field errors on invalid form values', async () => {
        const formMock = createMockForm();
        mockUseLoginForm.mockReturnValue(formMock);
        renderPage();
        const onSubmit = formMock.handleSubmit.mock.calls[0][0];
        await onSubmit({email: 'bad', password: 'short'});
        expect(formMock.setError).toHaveBeenCalledWith('email', {type: 'manual', message: 'Enter a valid email address'});
        expect(formMock.setError).toHaveBeenCalledWith('password', {type: 'manual', message: 'Password must be at least 8 characters'});
    });

    test('submits login when form values are valid', async () => {
        const formMock = createMockForm();
        mockUseLoginForm.mockReturnValue(formMock);
        renderPage();
        const onSubmit = formMock.handleSubmit.mock.calls[0][0];
        await onSubmit({email: 'test@example.com', password: 'Password123!'});
        expect(defaultActions.submitLogin).toHaveBeenCalledWith({
            email: 'test@example.com',
            password: 'Password123!',
        });
    });

    test('authenticated user with null hasVenues shows spinner until navigation', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: null, isLoading: true}));

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByLabelText('Loading')).toBeInTheDocument();
        expect(screen.queryByText(/log in/i)).not.toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('authenticated user with null hasVenues and isError renders ErrorState', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: null, isError: true, error: new Error('query failed')})
        );

        renderPage();

        expect(screen.getByText(/Something went wrong|Unable to load/)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
        expect(screen.queryByText(/log in/i)).not.toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('authenticated user with persisted hasVenues true and failed query renders ErrorState', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: true, venues: undefined, isError: true, error: new Error('query failed')})
        );

        renderPage();

        expect(screen.getByText(/Something went wrong|Unable to load/)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('unauthenticated user always sees form regardless of hasVenues', () => {
        mockSelectors({isAuthenticated: false, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: null, isLoading: true}));

        renderPage();

        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /log in/i})).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    test.each([
        ['no venues', false, '/onboarding'],
        ['venues', true, '/venues'],
    ])('after a failed read, a retry that finds %s leads on', (_found, hasVenues, path) => {
        mockSelectors({isAuthenticated: true, authInitialized: true});
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: null, isError: true, error: new Error('query failed')})
        );

        const view = renderPage();
        expect(screen.getByText(/Something went wrong|Unable to load/)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();

        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues, isError: false}));
        view.rerender(createPage());

        expect(mockNavigate).toHaveBeenCalledWith(path, {replace: true});
    });

    // ── Org-assigned staff (manager / hostess / staff) ──

    test('staff member goes straight to /dashboard, skipping onboarding', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true, user: {uid: 'staff-1'}});
        mockUseUser.mockReturnValue({data: {role: 'manager', venueIds: ['viva-1']}});
        // The owner-scoped venue query resolves empty for staff — must NOT route to onboarding.
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false}));

        renderPage();

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard', {replace: true});
        expect(mockNavigate).not.toHaveBeenCalledWith('/onboarding', {replace: true});
        expect(mockDispatch).not.toHaveBeenCalledWith(selectVenue('viva-1'));
    });

    test('staff member does not wait for the owner venue gate to resolve', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true, user: {uid: 'staff-1'}});
        mockUseUser.mockReturnValue({data: {role: 'hostess', venueIds: ['viva-1']}});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: null, isLoading: true}));

        renderPage();

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard', {replace: true});
    });

    test('staff member skips ErrorState when the owner venue gate fails', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true, user: {uid: 'staff-1'}});
        mockUseUser.mockReturnValue({data: {role: 'staff', venueIds: []}});
        mockUseOnboardingGate.mockReturnValue(
            gateDefaults({hasVenues: null, isError: true, error: new Error('gate failed')})
        );

        renderPage();

        expect(screen.queryByText(/Something went wrong|Unable to load/)).not.toBeInTheDocument();
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard', {replace: true});
    });

    test('somebody whose account is turned off goes to the dashboard, where they are told', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true, user: {uid: 'owner-2'}});
        mockUseUser.mockReturnValue({data: {id: 'owner-2', organizationId: 'org-1', role: 'venue_owner', isActive: false}});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false}));

        renderPage();

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard', {replace: true});
    });

    test('offers a retry when the profile cannot be read, instead of loading forever', () => {
        const refetch = vi.fn();
        mockSelectors({isAuthenticated: true, authInitialized: true, user: {uid: 'owner-1'}});
        mockUseUser.mockReturnValue({data: undefined, isError: true, refetch});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: null}));

        renderPage();
        fireEvent.click(screen.getByRole('button', {name: /retry|try again/i}));

        expect(refetch).toHaveBeenCalledOnce();
    });

    test('authenticated user shows spinner while profile resolves before routing', () => {
        mockSelectors({isAuthenticated: true, authInitialized: true, user: {uid: 'owner-1'}});
        mockUseUser.mockReturnValue({data: undefined});
        mockUseOnboardingGate.mockReturnValue(gateDefaults({hasVenues: false}));

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(screen.queryByText(/log in/i)).not.toBeInTheDocument();
    });
});
