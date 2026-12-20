import {render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {describe, expect, it} from 'vitest';

import ScheduleSummary from '@modules/reservations/schedule/components/ScheduleSummary';

describe('ScheduleSummary', () => {
    it('shows calculated occupancy, status and floor navigation', () => {
        render(<MemoryRouter><ScheduleSummary metrics={{reservations: 4, guests: 12, seatedTables: 3, totalTables: 4, occupancy: 75}}
            operatingStatus='closing_soon' /></MemoryRouter>);
        expect(screen.getByText('12')).toBeInTheDocument();
        expect(screen.getByText('75%')).toBeInTheDocument();
        expect(screen.getByText('3 of 4 seated')).toBeInTheDocument();
        expect(screen.getByText('Closing soon')).toBeInTheDocument();
        expect(screen.getByRole('link', {name: /View Floor Plan/})).toHaveAttribute('href', '/floor-maps');
    });
});
