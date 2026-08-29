import {useForm} from 'react-hook-form';

import {zodResolver} from '@utils/zodResolver';
import {createVenueSchema} from '@modules/venues/forms/createVenueSchema';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';

export function useCreateVenueForm() {
    return useForm<CreateVenueFormValues>({
        mode: 'onBlur',
        resolver: zodResolver(createVenueSchema),
        defaultValues: {
            name: '',
            type: 'nightclub' as CreateVenueFormValues['type'],
            address: '',
            active: true,
        },
    });
}
