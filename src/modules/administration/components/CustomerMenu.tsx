import {MenuItem} from '@mui/material';

import type {AskForAction, Customer} from '@modules/administration/types';
import {ACTION_LABELS} from '@modules/administration/utils/customerActions';
import {getCustomerActions} from '@modules/administration/utils/customers';
import CardMenu from '@modules/app/components/CardMenu';

interface CustomerMenuProps {
    customer: Customer;
    onAction: AskForAction;
}

function CustomerMenu({customer, onAction}: CustomerMenuProps) {
    return (
        <CardMenu label={`Actions for ${customer.organization.name}`}>
            {getCustomerActions(customer).toReversed().map((action) => (
                <MenuItem key={action} onClick={() => onAction(customer, action)}>{ACTION_LABELS[action]}</MenuItem>
            ))}
        </CardMenu>
    );
}

export default CustomerMenu;
