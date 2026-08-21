import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import type {VenuesHeaderProps} from '@modules/venues/types';
import VenuesHeader from '@modules/venues/components/VenuesHeader';
import {ThemeProvider} from '@utils/mui';

function renderComponent(props: Partial<VenuesHeaderProps> = {}) {
    const defaultProps = {
        onCreateClick: vi.fn(),
        venueCount: 2,
    };

    return render(
        <ThemeProvider>
            <VenuesHeader {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('VenuesHeader', () => {
    test('renders title and count', () => {
        renderComponent({venueCount: 3});

        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.getByText(/3 venues/)).toBeInTheDocument();
    });

    test('renders singular "venue" when count is 1', () => {
        renderComponent({venueCount: 1});

        expect(screen.getByText(/1 venue/)).toBeInTheDocument();
    });

    test('renders full helper string with em-dash suffix', () => {
        renderComponent({venueCount: 3});

        expect(screen.getByText(/3 venues — select one to manage/)).toBeInTheDocument();
        expect(screen.getByText(/select one to manage/)).toBeInTheDocument();
    });

    test('renders add button', () => {
        renderComponent();

        const button = screen.getByRole('button', {name: /add venue/i});
        expect(button).toBeInTheDocument();
    });

    test('calls onCreateClick when button is clicked', () => {
        const onCreateClick = vi.fn();
        renderComponent({onCreateClick});

        fireEvent.click(screen.getByRole('button', {name: /add venue/i}));

        expect(onCreateClick).toHaveBeenCalledTimes(1);
    });

    test('does not render a back arrow button on any breakpoint', () => {
        renderComponent();

        expect(screen.queryByRole('button', {name: /go back/i})).not.toBeInTheDocument();
    });

    test('title stands alone next to add button when no back arrow', () => {
        renderComponent();

        expect(screen.getByText('Venues')).toBeInTheDocument();

        const buttons = screen.getAllByRole('button');
        expect(buttons).toHaveLength(1);
    });

    test('renders divider', () => {
        renderComponent();

        expect(screen.getByRole('separator')).toBeInTheDocument();
    });

    test('add button renders below the divider in DOM order', () => {
        renderComponent();

        const divider = screen.getByRole('separator');
        const button = screen.getByRole('button', {name: /add venue/i});

        expect(divider.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });
});
