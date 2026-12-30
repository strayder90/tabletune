import {render} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import SpeedReports from '@/SpeedReports';

const useSpeedReports = vi.hoisted(() => vi.fn<(findPage: (pathname: string) => string | undefined) => void>());

vi.mock('@/hooks/useSpeedReports', () => ({useSpeedReports}));

test('the same page of two venues has one line in the report', () => {
    render(<SpeedReports />);
    const [findPage] = useSpeedReports.mock.calls[0]!;

    expect(findPage('/venues/k3Jd9sPq/edit')).toBe('/venues/:venueId/edit');
    expect(findPage('/venues/a8Xk2LmQ/edit')).toBe('/venues/:venueId/edit');
    expect(findPage('/administration/customers/k3Jd9sPq/details')).toBe('/administration/customers/:customerId/details');
    expect(findPage('/dashboard')).toBe('/dashboard');
    expect(findPage('/operations/schedule')).toBe('/operations/schedule');
});
