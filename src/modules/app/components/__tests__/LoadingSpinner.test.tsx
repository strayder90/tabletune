import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';

describe('LoadingSpinner', () => {
    test('renders a CircularProgress with aria-label Loading', () => {
        render(<LoadingSpinner />);

        const spinner = screen.getByRole('progressbar', {name: /loading/i});
        expect(spinner).toBeInTheDocument();
    });

    test('renders with MUI CircularProgress root class', () => {
        const {container} = render(<LoadingSpinner />);

        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });

    test('renders inside a centered flex container', () => {
        const {container} = render(<LoadingSpinner />);

        const box = container.firstElementChild as HTMLElement;
        expect(box).toBeTruthy();
        expect(box).toHaveClass('MuiBox-root');
    });

    test('snapshot — structural check', () => {
        const {container} = render(<LoadingSpinner />);

        const progress = container.querySelector('.MuiCircularProgress-root');
        expect(progress).toBeTruthy();
        expect(progress?.getAttribute('aria-label')).toBe('Loading');
    });
});
