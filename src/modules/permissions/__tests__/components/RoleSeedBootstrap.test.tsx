import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render} from '@testing-library/react';

import RoleSeedBootstrap from '@/modules/permissions/components/RoleSeedBootstrap';

const mockUseRoleSeed = vi.hoisted(() => vi.fn());

vi.mock('@/modules/permissions/hooks/useRoleSeed', () => ({
    useRoleSeed: () => mockUseRoleSeed(),
}));

describe('RoleSeedBootstrap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseRoleSeed.mockReturnValue(undefined);
    });

    test('renders nothing (null component)', () => {
        const {container} = render(<RoleSeedBootstrap />);

        expect(mockUseRoleSeed).toHaveBeenCalledTimes(1);
        expect(container).toBeEmptyDOMElement();
    });

    test('calls useRoleSeed exactly once per mount', () => {
        const {unmount} = render(<RoleSeedBootstrap />);

        expect(mockUseRoleSeed).toHaveBeenCalledTimes(1);

        unmount();
        render(<RoleSeedBootstrap />);

        // A fresh mount triggers the seed hook again — the hook's own one-shot
        // guard keeps re-mounts from double-seeding.
        expect(mockUseRoleSeed).toHaveBeenCalledTimes(2);
    });
});