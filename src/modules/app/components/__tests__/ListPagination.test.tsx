import {render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import ListPagination from '@modules/app/components/ListPagination';

describe('ListPagination', () => {
    test.each([
        [{total: 1, noun: 'event'}, 'Showing 1 of 1 event'],
        [{total: 6, noun: 'event'}, 'Showing 1–6 of 6 events'],
        [{total: 23, noun: 'user', paging: {page: 3, pageSize: 10, label: 'Pages', onChange: vi.fn()}}, 'Showing 21–23 of 23 users'],
    ])('says which part of the list is shown: %o', (props, text) => {
        render(<ListPagination {...props} />);

        expect(screen.getByText(text)).toBeInTheDocument();
    });
});
