import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

vi.mock('react-router-dom', () => ({
    Outlet: function MockOutlet() {
        return <div data-testid='outlet-placeholder'/>;
    },
}));

import AuthorizationLayout from '@modules/authorization/layout/AuthorizationLayout';

describe('AuthorizationLayout', () => {
    test('renders logo and outlet placeholder', () => {
        render(<AuthorizationLayout/>);

        const logo = screen.getByAltText('Logo');
        expect(logo).toBeInTheDocument();
        expect(logo).toHaveAttribute('src', '/tabletune-logo.png');

        expect(screen.getByTestId('outlet-placeholder')).toBeInTheDocument();
    });
});
