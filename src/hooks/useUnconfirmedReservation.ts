import {useCallback, useRef, useState} from 'react';
import {useMutation, useQueryClient} from '@tanstack/react-query';

import {reservationKeys} from '@/hooks/queryKeys';
import {showingSaved} from '@/hooks/showingSaved';
import {findUnconfirmedReservation, UnconfirmedReservationError} from '@/services/reservation-transactions';

export const NOT_SAVED_NOTICE = 'The reservation was not saved. You can save it now.';

interface UnconfirmedReservationOptions {
    /** The booking was saved after all. */
    onFound: () => void;
    /** It was not, so it can safely be saved again. */
    onMissing: () => void;
}

/**
 * For a form with a new booking. When the connection broke while saving, nobody knows whether the booking is there, and a second
 * save could book twice. Pass every failed save to `remember`; `action` is there when this can be looked up.
 */
export function useUnconfirmedReservation({onFound, onMissing}: UnconfirmedReservationOptions) {
    const client = useQueryClient();
    const [reservationId, setReservationId] = useState<string | null>(null);
    const remembered = useRef<string | null>(null);
    const {mutate, isPending, isError, reset} = useMutation({
        mutationFn: (id: string) => showingSaved(client, () => findUnconfirmedReservation(id)),
        onSuccess: (isThere, id) => {
            if (isThere) void client.invalidateQueries({queryKey: reservationKeys.all});

            // The form is about somebody else by now.
            if (remembered.current !== id) return;

            forget();

            if (!isThere) {
                onMissing();

                return;
            }

            onFound();
        },
    });

    const keep = useCallback((id: string | null) => {
        reset();
        remembered.current = id;
        setReservationId(id);
    }, [reset]);

    /** For a form that starts anew. */
    const forget = useCallback(() => keep(null), [keep]);

    return {
        remember: (cause: unknown) => keep(cause instanceof UnconfirmedReservationError ? cause.reservationId : null),
        forget,
        action: reservationId === null ? undefined : {
            label: isPending ? 'Checking...' : isError ? 'No answer. Check again' : 'Check reservation',
            busy: isPending,
            onClick: () => mutate(reservationId),
        },
    };
}
