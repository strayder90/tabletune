import {describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

import AuthorizationLayout from '@modules/authorization/layout/AuthorizationLayout';
import {ThemeProvider} from '@utils/mui';

vi.mock('react-router-dom', () => ({
    Outlet: function MockOutlet() {
        return <div data-testid='outlet-placeholder'/>;
    },
}));

describe('AuthorizationLayout', () => {
    test('renders logo and outlet placeholder', () => {
        render(<AuthorizationLayout/>);

        expect(screen.getByAltText('Logo')).toBeInTheDocument();
        expect(screen.getByTestId('outlet-placeholder')).toBeInTheDocument();
    });

    test.each([['light', '/tabletune-logo-light.svg'], ['dark', '/tabletune-logo.svg']])('shows the logo that can be seen on the %s theme', (mode, src) => {
        localStorage.setItem('tabletune.theme', mode);
        render(<ThemeProvider><AuthorizationLayout/></ThemeProvider>);

        expect(screen.getByAltText('Logo')).toHaveAttribute('src', src);
        localStorage.removeItem('tabletune.theme');
    });
});
