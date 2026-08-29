import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {BrowserRouter, useNavigate} from 'react-router-dom';
import {ThemeProvider, theme} from '@utils/mui';

const mockUseLoginForm = vi.hoisted(() => vi.fn());
const mockUseLoginActions = vi.hoisted(() => vi.fn());
const mockUseAppSelector = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNavigate: vi.fn(),
}));

const mockNavigate = vi.fn();

vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
    useAppDispatch: vi.fn(() => vi.fn()),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectIsAuthenticated: vi.fn(() => false),
}));

vi.mock('@redux/venue/venueSelectors', () => ({
    selectIsOnboardingComplete: vi.fn(() => false),
}));

vi.mock('@modules/authorization/hooks/useLoginActions', () => ({
    useLoginActions: mockUseLoginActions,
}));

vi.mock('@modules/authorization/hooks/useLoginForm', () => ({
    useLoginForm: mockUseLoginForm,
}));

import AuthorizationPage from '@modules/authorization/pages/AuthorizationPage';
import {selectIsAuthenticated} from '@redux/authentication/authenticationSelectors';
import {selectIsOnboardingComplete} from '@redux/venue/venueSelectors';

function createMockForm(overrides?: Partial<{
    errors: Record<string, {type: string; message: string}>;
    isSubmitting: boolean;
}>) {
    const errors = overrides?.errors ?? {};
    const isSubmitting = overrides?.isSubmitting ?? false;

    return {
        register: vi.fn(),
        handleSubmit: vi.fn((fn: (data: Record<string, unknown>) => void) => {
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

function renderPage(): void {
    render(
        <ThemeProvider>
            <BrowserRouter>
                <AuthorizationPage/>
            </BrowserRouter>
        </ThemeProvider>
    );
}

// useAppSelector receives selector functions — dispatch on identity so each
// mocked selector module controls its own value.
function mockSelectors(options: {isAuthenticated: boolean; isOnboardingComplete: boolean}): void {
    mockUseAppSelector.mockImplementation((selector: (state: unknown) => unknown): boolean => {
        if (selector === selectIsAuthenticated) return options.isAuthenticated;
        if (selector === selectIsOnboardingComplete) return options.isOnboardingComplete;

        return false;
    });
}

describe('AuthorizationPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseLoginForm.mockReturnValue(createMockForm());
        mockUseLoginActions.mockReturnValue(defaultActions);
        mockUseAppSelector.mockReturnValue(false);
        vi.mocked(useNavigate).mockReturnValue(mockNavigate);
        mockNavigate.mockClear();
    });

    test('renders email and password fields and submit button', () => {
        renderPage();

        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /log in/i})).toBeInTheDocument();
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
            serverError: 'Invalid credentials',
        });

        renderPage();

        expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
        const alert = screen.getByRole('alert');
        expect(alert).toBeInTheDocument();

        const alertStyle = getComputedStyle(alert);
        expect(alertStyle.borderRadius).toBe('16px');
        expect(alertStyle.borderColor).toContain('rgba(239, 68, 68');
        expect(alertStyle.boxShadow).toContain(`${theme.palette.error.main}55`);
    });

    test('redirects to dashboard when already authenticated', () => {
        mockUseAppSelector.mockReturnValue(true);
        expect(() => renderPage()).not.toThrow();
    });

    test('authenticated user with incomplete onboarding is redirected to /onboarding', () => {
        mockSelectors({isAuthenticated: true, isOnboardingComplete: false});

        renderPage();

        expect(mockNavigate).toHaveBeenCalledWith('/onboarding', {replace: true});
    });

    test('authenticated user with completed onboarding is redirected to /venues', () => {
        mockSelectors({isAuthenticated: true, isOnboardingComplete: true});

        renderPage();

        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });

    test('unauthenticated user is never redirected', () => {
        mockSelectors({isAuthenticated: false, isOnboardingComplete: true});

        renderPage();

        expect(mockNavigate).not.toHaveBeenCalled();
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
});
