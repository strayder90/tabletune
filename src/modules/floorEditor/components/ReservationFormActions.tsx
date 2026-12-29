import {useWatch} from 'react-hook-form';
import type {Control} from 'react-hook-form';
import type {ComponentProps} from 'react';

import EntityFormActions from '@modules/app/components/EntityFormActions';
import type {createReservationFormSchema, ReservationFormValues} from '@modules/floorEditor/utils/reservationForm';

interface ReservationFormActionsProps extends ComponentProps<typeof EntityFormActions> {
    control: Control<ReservationFormValues>;
    schema: ReturnType<typeof createReservationFormSchema>;
}

/**
 * Offers Create as soon as every required field is filled. It checks the fields themselves: `formState.isValid` is worked out
 * later, and typing while the event or "Reserved by" is filled in automatically can leave it at an outdated "no".
 * On its own, so that a typed letter draws only the buttons again.
 */
function ReservationFormActions({control, schema, saveDisabled, ...props}: ReservationFormActionsProps) {
    const values = useWatch({control});

    return <EntityFormActions {...props} saveDisabled={saveDisabled || (!props.editing && !schema.safeParse(values).success)} />;
}

export default ReservationFormActions;
