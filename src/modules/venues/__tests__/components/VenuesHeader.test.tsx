import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import type {VenuesHeaderProps} from '@modules/venues/types';
import VenuesHeader from '@modules/venues/components/VenuesHeader';
import {ThemeProvider} from '@utils/mui';

const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

function renderComponent(props: Partial<VenuesHeaderProps> = {}) {
    const defaultProps = {
        onCreateClick: vi.fn(),
        venueCount: 2,
    };

    return render(
        <MemoryRouter>
            <ThemeProvider>
                <VenuesHeader {...defaultProps} {...props} />
            </ThemeProvider>
        </MemoryRouter>
    );
}

describe('VenuesHeader', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
    });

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

    test('renders back arrow button', () => {
        renderComponent();

        expect(screen.getByRole('button', {name: 'Go back'})).toBeInTheDocument();
    });

    test('back arrow navigates back on click', () => {
        renderComponent();

        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));

        expect(mockNavigate).toHaveBeenCalledWith(-1);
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

    test('hides back arrow on desktop (md+) while keeping title, helper and add button', () => {
        // Override the global mobile matchMedia mock to simulate a desktop (md+) viewport.
        const originalMatchMedia = window.matchMedia;
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches: true,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })) as unknown as typeof window.matchMedia;

        try {
            renderComponent();

            expect(screen.queryByRole('button', {name: 'Go back'})).not.toBeInTheDocument();
            expect(screen.getByText('Venues')).toBeInTheDocument();
            expect(screen.getByText(/select one to manage/)).toBeInTheDocument();
            expect(screen.getByRole('button', {name: /add venue/i})).toBeInTheDocument();
        } finally {
            window.matchMedia = originalMatchMedia;
        }
    });
});
