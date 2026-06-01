import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui/ThemeProvider';

describe('ThemeProvider', () => {
    test('renders children with MUI theme', () => {
        render(
            <ThemeProvider>
                <div data-testid='child'>Hello</div>
            </ThemeProvider>
        );
        expect(screen.getByTestId('child')).toHaveTextContent('Hello');
    });

    test('provides CssBaseline (renders without error)', () => {
        expect(() =>
            render(
                <ThemeProvider>
                    <span>content</span>
                </ThemeProvider>
            )
        ).not.toThrow();
    });
});
