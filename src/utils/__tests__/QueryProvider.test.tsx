import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import {QueryProvider} from '@utils/react-query/QueryProvider';

describe('QueryProvider', () => {
    test('renders children wrapped in QueryClientProvider', () => {
        render(
            <QueryProvider>
                <div data-testid='child'>Hello World</div>
            </QueryProvider>
        );

        expect(screen.getByTestId('child')).toBeDefined();
        expect(screen.getByText('Hello World')).toBeDefined();
    });

    test('renders nested content', () => {
        render(
            <QueryProvider>
                <span>Nested Content</span>
            </QueryProvider>
        );

        expect(screen.getByText('Nested Content')).toBeDefined();
    });
});
