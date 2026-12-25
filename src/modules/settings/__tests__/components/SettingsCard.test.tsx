import React from 'react';
import {describe, expect, test} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import SellOutlined from '@mui/icons-material/SellOutlined';
import Storefront from '@mui/icons-material/Storefront';

import {ThemeProvider} from '@utils/mui';
import SettingsCard from '@modules/settings/components/SettingsCard';

function renderCard(to?: string) {
    const card = (
        <SettingsCard
            title='Venue'
            description='Manage venue information.'
            meta='Address, contact'
            metaIcon={SellOutlined}
            icon={Storefront}
            accentToken='blue'
            to={to}
        />
    );

    return render(
        <MemoryRouter initialEntries={['/settings']}>
            <ThemeProvider>
                <Routes>
                    <Route path='settings' element={card} />
                    <Route path='venues' element={<div>venues-target</div>} />
                </Routes>
            </ThemeProvider>
        </MemoryRouter>
    );
}

describe('SettingsCard', () => {
    test('opens its page when clicked', () => {
        renderCard('/venues');

        fireEvent.click(screen.getByRole('link', {name: /Venue/}));

        expect(screen.getByText('venues-target')).toBeInTheDocument();
    });

    test('says "Coming soon" and leads nowhere without a page', () => {
        renderCard();

        expect(screen.getByText('Coming soon')).toBeInTheDocument();
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
});
