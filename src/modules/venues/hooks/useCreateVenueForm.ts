import {useForm} from 'react-hook-form';

import {zodResolver} from '@utils/zodResolver';
import {createVenueSchema} from '@modules/venues/forms/createVenueSchema';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import {defaultServiceHours} from '@/utils/venue-time';
import {getDefaultVenueTimeZone} from '@/utils/venue-timezones';

export function useCreateVenueForm() {
    return useForm<CreateVenueFormValues>({
        resolver: zodResolver(createVenueSchema),
        defaultValues: {
            name: '',
            type: 'nightclub' as CreateVenueFormValues['type'],
            address: '',
            active: true,
            dayToDayBusiness: false,
            defaultFloorCount: 1,
            timeZone: getDefaultVenueTimeZone(),
            serviceHours: defaultServiceHours(),
        },
    });
}
