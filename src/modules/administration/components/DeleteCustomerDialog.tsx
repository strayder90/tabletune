import {useState} from 'react';
import {Box, Typography} from '@mui/material';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';

import type {CustomerActionProps} from '@modules/administration/types';
import ActionDialog from '@modules/app/components/ActionDialog';
import AppBanner from '@modules/app/components/AppBanner';
import FormField from '@modules/app/components/FormField';

const CONSEQUENCES = [
    {title: 'Deleted for good', text: 'All venues, floors, tables, events, reservations and guests, the whole team with its roles, and the messages to support.'},
    {title: 'Stays', text: 'Their payments, and their logins in Firebase. Nobody can use the app with such a login.'},
];

/** Asks for the name, because nothing brings a deleted customer back. */
function DeleteCustomerDialog({customer: {organization: {name, deletionRequestedAt}}, onConfirm, ...dialog}: CustomerActionProps) {
    const [typed, setTyped] = useState('');
    const [wasAsked] = useState(Boolean(deletionRequestedAt));
    const isTakenBack = wasAsked && !deletionRequestedAt;

    return (
        <ActionDialog
            {...dialog}
            title={`Delete ${name}?`}
            titleIcon={<DeleteOutlined sx={{color: 'error.main', fontSize: 30}} />}
            confirmLabel={dialog.busy ? 'Deleting...' : 'Delete'}
            confirmVariant='outlined'
            confirmColor='error'
            confirmDisabled={isTakenBack || typed.trim() !== name.trim()}
            onConfirm={() => onConfirm({kind: 'delete'})}
        >
            {isTakenBack && <AppBanner severity='error'>The owner has just cancelled the request. Close this window and keep the organization.</AppBanner>}
            <AppBanner severity='warning'>This can&apos;t be undone. To only stop their access, pause them instead.</AppBanner>
            {CONSEQUENCES.map(({title, text}) => (
                <Box key={title}>
                    <Typography variant='body2' sx={{fontWeight: 700, mb: 0.5}}>{title}</Typography>
                    <Typography variant='body2' color='text.secondary'>{text}</Typography>
                </Box>
            ))}
            <FormField
                label={`Type "${name}" to confirm`}
                Icon={EditNoteOutlined}
                autoComplete='off'
                disabled={dialog.busy}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
            />
        </ActionDialog>
    );
}

export default DeleteCustomerDialog;
