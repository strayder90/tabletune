import {afterEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import PermissionsTabs from '@/modules/permissions/components/PermissionsTabs';

describe('PermissionsTabs', () => {
    test('renders the Roles and Permissions tabs', () => {
        render(
            <ThemeProvider>
                <PermissionsTabs value='roles' onChange={vi.fn()} />
            </ThemeProvider>
        );

        expect(screen.getByRole('tab', {name: /roles/i})).toBeInTheDocument();
        expect(screen.getByRole('tab', {name: /permissions/i})).toBeInTheDocument();
    });

    test('marks the active tab as selected', () => {
        render(
            <ThemeProvider>
                <PermissionsTabs value='permissions' onChange={vi.fn()} />
            </ThemeProvider>
        );

        expect(screen.getByRole('tab', {name: /permissions/i})).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('tab', {name: /roles/i})).toHaveAttribute('aria-selected', 'false');
    });

    test('fires onChange with the roles value when Roles is clicked', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <PermissionsTabs value='permissions' onChange={onChange} />
            </ThemeProvider>
        );

        fireEvent.click(screen.getByRole('tab', {name: /roles/i}));

        expect(onChange).toHaveBeenCalledWith('roles');
    });

    test('fires onChange with the permissions value when Permissions is clicked', () => {
        const onChange = vi.fn();
        render(
            <ThemeProvider>
                <PermissionsTabs value='roles' onChange={onChange} />
            </ThemeProvider>
        );

        fireEvent.click(screen.getByRole('tab', {name: /permissions/i}));

        expect(onChange).toHaveBeenCalledWith('permissions');
    });
});
describe('on a screen too narrow for both tabs', () => {
    afterEach(() => {
        localStorage.clear();
        vi.unstubAllGlobals();
    });

    /** The browser reports that the last tab is out of sight. */
    function arrowColor(mode: string): string {
        vi.stubGlobal('IntersectionObserver', class {
            constructor(private report: (entries: {isIntersecting: boolean}[]) => void) {}
            observe() { this.report([{isIntersecting: false}]); }
            disconnect() {}
        });
        localStorage.setItem('tabletune.theme', mode);
        const {container, unmount} = render(<ThemeProvider><PermissionsTabs value='roles' onChange={vi.fn()} /></ThemeProvider>);
        const {color} = getComputedStyle(container.querySelector('.MuiTabs-scrollButtons')!);

        unmount();

        return color;
    }

    test('the arrow to the other tab is not white on white in the light theme', () => {
        expect(arrowColor('dark')).toMatch(/^rgba\(255, ?255, ?255/);
        expect(arrowColor('light')).not.toMatch(/^rgba?\(255, ?255, ?255/);
    });
});
