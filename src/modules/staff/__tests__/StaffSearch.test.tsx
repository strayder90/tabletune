import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import StaffSearch from '@modules/staff/components/StaffSearch';

function renderComponent(props: {value?: string; onChange?: (value: string) => void} = {}) {
    const defaultProps = {
        value: '',
        onChange: vi.fn(),
    };

    return render(
        <ThemeProvider>
            <StaffSearch {...defaultProps} {...props} />
        </ThemeProvider>
    );
}

describe('StaffSearch', () => {
    test('renders search input with placeholder', () => {
        renderComponent();
        expect(screen.getByPlaceholderText('Search users...')).toBeInTheDocument();
    });

    test('displays the provided value', () => {
        renderComponent({value: 'Maria'});
        expect(screen.getByPlaceholderText('Search users...')).toHaveValue('Maria');
    });

    test('calls onChange when user types', () => {
        const onChange = vi.fn();
        renderComponent({onChange});

        fireEvent.change(screen.getByPlaceholderText('Search users...'), {target: {value: 'test'}});
        expect(onChange).toHaveBeenCalledWith('test');
    });

    test('renders search icon', () => {
        const {container} = renderComponent();
        // MUI SearchOutlined icon renders as an SVG inside the input adornment
        const svg = container.querySelector('svg');
        expect(svg).toBeInTheDocument();
    });
});
