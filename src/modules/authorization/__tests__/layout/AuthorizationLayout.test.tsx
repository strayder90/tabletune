import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import AuthorizationLayout from '@modules/authorization/layout/AuthorizationLayout';
import {ThemeProvider} from '@utils/mui';

function renderLogin() {
    render(<ThemeProvider><MemoryRouter initialEntries={['/']}><Routes>
        <Route element={<AuthorizationLayout/>}><Route path='/' element={<div data-testid='outlet-placeholder'/>}/></Route>
    </Routes></MemoryRouter></ThemeProvider>);
}

describe('AuthorizationLayout', () => {
    test('renders logo and outlet placeholder', () => {
        renderLogin();

        expect(screen.getByAltText('Logo')).toBeInTheDocument();
        expect(screen.getByTestId('outlet-placeholder')).toBeInTheDocument();
    });

    test.each([['light', '/tabletune-logo-light.svg'], ['dark', '/tabletune-logo.svg']])('shows the logo that can be seen on the %s theme', (mode, src) => {
        localStorage.setItem('tabletune.theme', mode);
        renderLogin();

        expect(screen.getByAltText('Logo')).toHaveAttribute('src', src);
        localStorage.removeItem('tabletune.theme');
    });
});
