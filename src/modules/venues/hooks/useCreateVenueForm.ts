import {useForm} from 'react-hook-form';

import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';

export function useCreateVenueForm() {
    return useForm<CreateVenueFormValues>({
        mode: 'onBlur',
        defaultValues: {
            name: '',
            type: 'nightclub' as CreateVenueFormValues['type'],
            address: '',
            active: true,
        },
    });
}
