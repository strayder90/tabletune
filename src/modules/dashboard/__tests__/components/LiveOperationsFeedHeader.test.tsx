import React from 'react';
import {describe, expect, test} from 'vitest';
import {render, screen} from '@testing-library/react';

import LiveOperationsFeedHeader from '@modules/dashboard/components/LiveOperationsFeedHeader';

describe('LiveOperationsFeedHeader', () => {
    test('renders the title as an h5 heading with bold weight', () => {
        render(
            <LiveOperationsFeedHeader
                title='Live Operations Feed'
                description='Real-time event operations and recent activity.'
            />
        );

        const heading = screen.getByRole('heading', {name: 'Live Operations Feed'});

        expect(heading).toBeInTheDocument();
        expect(heading.className).toContain('MuiTypography-h5');
        expect(heading).toHaveStyle('font-weight: 700');
    });

    test('renders the description as body2 secondary text', () => {
        render(
            <LiveOperationsFeedHeader
                title='Live Operations Feed'
                description='Real-time event operations and recent activity.'
            />
        );

        const description = screen.getByText('Real-time event operations and recent activity.');

        expect(description).toBeInTheDocument();
        expect(description.className).toContain('MuiTypography-body2');
    });

    test('renders the title before the description', () => {
        render(
            <LiveOperationsFeedHeader
                title='Live Operations Feed'
                description='Real-time event operations and recent activity.'
            />
        );

        const title = screen.getByRole('heading', {name: 'Live Operations Feed'});
        const description = screen.getByText('Real-time event operations and recent activity.');

        expect(title.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});
