import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import type {VenuesHeaderProps} from '@modules/venues/types';
import VenuesHeader from '@modules/venues/components/VenuesHeader';
import {createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import {ThemeProvider} from '@utils/mui';

const mockUsePermissionGate = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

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
    beforeEach(() => {
        vi.clearAllMocks();
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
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

    describe('venues CREATE gate', () => {
        test('given venues CREATE, when the header renders, then the add button is offered', () => {
            // GIVEN a role that may create venues
            mockUsePermissionGate.mockReturnValue(createRoleGate({resources: ['venues']}));

            // WHEN the header renders
            renderComponent();

            // THEN the primary action is present
            expect(screen.getByRole('button', {name: /add venue/i})).toBeInTheDocument();
        });

        test('given no venues CREATE, when the header renders, then the add button is hidden', () => {
            // GIVEN a read-only venue role (venues READ but not CREATE)
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN the header renders
            renderComponent();

            // THEN no create affordance is offered at all
            expect(screen.queryByRole('button', {name: /add venue/i})).not.toBeInTheDocument();
            expect(screen.queryAllByRole('button')).toHaveLength(0);
        });

        test('given an unresolved gate, when the header renders, then the add button is hidden', () => {
            // GIVEN the role document has not settled — fail closed rather than
            // flashing a create action at a read-only operator
            mockUsePermissionGate.mockReturnValue(createPermissionGate({isReady: false}));

            // WHEN the header renders
            renderComponent();

            // THEN nothing create-shaped is in the DOM
            expect(screen.queryByRole('button', {name: /add venue/i})).not.toBeInTheDocument();
        });

        test('given no venues CREATE, when the header renders, then the title and count still show', () => {
            // GIVEN a read-only role
            mockUsePermissionGate.mockReturnValue(createRoleGate({}));

            // WHEN the header renders
            renderComponent({venueCount: 3});

            // THEN the page remains usable for venue selection
            expect(screen.getByText('Venues')).toBeInTheDocument();
            expect(screen.getByText(/3 venues/)).toBeInTheDocument();
        });
    });
});
