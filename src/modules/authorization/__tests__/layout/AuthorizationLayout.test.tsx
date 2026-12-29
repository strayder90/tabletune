import React from 'react';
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

        const logo = screen.getByAltText('Logo');
        expect(logo).toBeInTheDocument();
        expect(logo).toHaveAttribute('src', '/tabletune-logo.png');

        expect(screen.getByTestId('outlet-placeholder')).toBeInTheDocument();
    });

    test.each([['light', 'invert(1)'], ['dark', '']])('draws the white logo so that it can be seen on the %s theme', (mode, filter) => {
        localStorage.setItem('tabletune.theme', mode);
        render(<ThemeProvider><AuthorizationLayout/></ThemeProvider>);

        expect(getComputedStyle(screen.getByAltText('Logo').closest('.MuiAvatar-root')!).filter).toBe(filter);
        localStorage.removeItem('tabletune.theme');
    });
});
