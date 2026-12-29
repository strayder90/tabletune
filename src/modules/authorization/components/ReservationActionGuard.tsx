import React from 'react';
import {useMatch} from 'react-router-dom';

import PermissionGuard from '@modules/authorization/components/PermissionGuard';
import {PermissionAction} from '@/utils/permission';

/**
 * Asks for the permission that the open address needs: CREATE for the new booking form, UPDATE for the edit form, otherwise READ.
 *
 * One guard for all of them, because separate ones would make React build the whole list again each time a form opens or closes.
 * `useMatch` reads an address like the router does, so another spelling of it (`/edit/`) asks for the same permission.
 */
function ReservationActionGuard(): React.JSX.Element {
    const isAdd = useMatch('/operations/reservations/add') !== null;
    const isEdit = useMatch('/operations/reservations/:reservationId/edit') !== null;
    const action = isAdd ? PermissionAction.CREATE : isEdit ? PermissionAction.UPDATE : PermissionAction.READ;

    return <PermissionGuard resource='reservations' action={action} />;
}

export default ReservationActionGuard;
