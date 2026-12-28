import {MenuItem} from '@mui/material';

import type {AskForAction, Customer} from '@modules/administration/types';
import {ACTION_ICONS, ACTION_LABELS} from '@modules/administration/utils/customerActions';
import {getCustomerActions} from '@modules/administration/utils/customers';
import CardMenu from '@modules/app/components/CardMenu';

interface CustomerMenuProps {
    customer: Customer;
    onAction: AskForAction;
}

function CustomerMenu({customer, onAction}: CustomerMenuProps) {
    return (
        <CardMenu label={`Actions for ${customer.organization.name}`}>
            {getCustomerActions(customer).toReversed().map((action) => {
                const {Icon, color} = ACTION_ICONS[action];

                return (
                    <MenuItem key={action} onClick={() => onAction(customer, action)} sx={action === 'delete' ? {borderTop: 1, borderColor: 'divider'} : undefined}>
                        <Icon sx={{fontSize: 18, mr: 1.5, color}} />
                        {ACTION_LABELS[action]}
                    </MenuItem>
                );
            })}
        </CardMenu>
    );
}

export default CustomerMenu;
