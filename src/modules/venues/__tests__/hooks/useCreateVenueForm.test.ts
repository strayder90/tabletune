import {describe, expect, test} from 'vitest';
import {renderHook, act, waitFor} from '@testing-library/react';

import {useCreateVenueForm} from '@modules/venues/hooks/useCreateVenueForm';
import {defaultServiceHours} from '@/utils/venue-time';
import {getDefaultVenueTimeZone} from '@/utils/venue-timezones';

describe('useCreateVenueForm', () => {
    test('initializes with default values', () => {
        const {result} = renderHook(() => useCreateVenueForm());

        expect(result.current.getValues()).toEqual({
            name: '',
            type: 'nightclub',
            address: '',
            active: true,
            dayToDayBusiness: false,
            defaultFloorCount: 1,
            timeZone: getDefaultVenueTimeZone(),
            serviceHours: defaultServiceHours(),
        });
    });

    test('reports regex error for name with disallowed characters via zod resolver', async () => {
        const {result} = renderHook(() => useCreateVenueForm());

        act(() => {
            result.current.setValue('name', "Dave's Place", {shouldValidate: true});
        });

        await waitFor(() => {
            expect(result.current.formState.errors.name?.message).toBe(
                'Only letters, numbers, and spaces allowed'
            );
        });
    });

    test('reports required error for empty name via zod resolver', async () => {
        const {result} = renderHook(() => useCreateVenueForm());

        act(() => {
            result.current.setValue('name', '', {shouldValidate: true});
        });

        await waitFor(() => {
            expect(result.current.formState.errors.name?.message).toBe('Name is required');
        });
    });

    test('clears name error once value satisfies the schema', async () => {
        const {result} = renderHook(() => useCreateVenueForm());

        act(() => {
            result.current.setValue('name', "Dave's Place", {shouldValidate: true});
        });

        await waitFor(() => {
            expect(result.current.formState.errors.name).toBeDefined();
        });

        act(() => {
            result.current.setValue('name', 'The Ritz Club', {shouldValidate: true});
        });

        await waitFor(() => {
            expect(result.current.formState.errors.name).toBeUndefined();
        });
    });

    test('resolves trigger as valid once all fields satisfy the schema', async () => {
        const {result} = renderHook(() => useCreateVenueForm());

        act(() => {
            result.current.setValue('name', 'The Ritz Club');
            result.current.setValue('address', '123 Main Street');
        });

        let isValid = false;

        await act(async () => {
            isValid = await result.current.trigger();
        });

        expect(isValid).toBe(true);
    });
});
