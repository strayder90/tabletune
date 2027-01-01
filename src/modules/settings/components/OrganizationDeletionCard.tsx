import {useState} from 'react';
import {Box, Button, Stack, Typography} from '@mui/material';
import DeleteForeverOutlined from '@mui/icons-material/DeleteForeverOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import UndoRounded from '@mui/icons-material/UndoRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';

import AppBanner from '@modules/app/components/AppBanner';
import ConfirmDialog from '@modules/app/components/ConfirmDialog';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import FormField from '@modules/app/components/FormField';
import CountedHelperText from '@modules/settings/components/CountedHelperText';
import SettingsPanel from '@modules/settings/components/SettingsPanel';
import {useCancelDeletion, useRequestDeletion} from '@/hooks/organizations.hooks';
import type {Organization} from '@/types/firestore';
import {formatDateTime} from '@/utils/date-utils';
import {getDeletionWindow, MAX_DELETION_REASON_LENGTH} from '@/utils/organizationDeletion';
import {toShownError} from '@utils/errors/appError';
import {formButtonSx} from '@utils/mui/formButtonSx';

interface OrganizationDeletionCardProps {
    organization: Pick<Organization, 'id' | 'name' | 'pausedAt' | 'deletionRequestedAt' | 'deletionReason'>;
}

const buttonSx = {...formButtonSx, alignSelf: {sm: 'flex-start'}, px: 2.5};

/** Lets the main owner ask TableTune to delete everything, and take that back until it happens. */
function OrganizationDeletionCard({organization: {id, name, pausedAt, deletionRequestedAt, deletionReason}}: OrganizationDeletionCardProps) {
    const [reason, setReason] = useState('');
    const [asking, setAsking] = useState(false);
    const request = useRequestDeletion();
    const cancel = useCancelDeletion();
    const period = deletionRequestedAt ? getDeletionWindow(deletionRequestedAt) : null;

    const handleClose = () => {
        if (request.isPending) return;

        request.reset();
        setAsking(false);
    };

    const handleRequest = () => request.mutate({organizationId: id, reason: reason.trim() || null}, {
        onSuccess: () => {
            setAsking(false);
            setReason('');
        },
    });

    return (
        <SettingsPanel danger title='Delete organization' helper='Everything your team has in TableTune, for good.' Icon={WarningAmberRounded}>
            {period ? (
                <Stack spacing={2}>
                    <AppBanner severity='warning'>
                        <Typography variant='body2' sx={{fontWeight: 700}}>You asked us to delete {name}</Typography>
                        <Typography variant='body2'>
                            {`We delete it between ${formatDateTime(period.from)} and ${formatDateTime(period.until)}. ${pausedAt
                                ? 'Your organization is paused, so please write to us if you want to cancel.' : 'Until then everything works as before, and you can cancel.'}`}
                        </Typography>
                        {deletionReason && (
                            <Typography variant='body2' sx={{mt: 1, color: 'text.secondary', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>
                                Your reason: {deletionReason}
                            </Typography>
                        )}
                    </AppBanner>
                    {cancel.error && <ErrorBanner error={toShownError(cancel.error, 'cancel-deletion')!} />}
                    {/* TableTune begins the deletion with a pause, and the rules refuse to cancel from then on. */}
                    {!pausedAt && (
                        <Button variant='outlined' startIcon={<UndoRounded />} disabled={cancel.isPending} onClick={() => cancel.mutate({organizationId: id})} sx={buttonSx}>
                            {cancel.isPending ? 'Cancelling...' : 'Keep my organization'}
                        </Button>
                    )}
                </Stack>
            ) : (
                <Stack spacing={2}>
                    <Typography variant='body2'>
                        We delete <Box component='strong'>{name}</Box> with all its venues, floor plans, reservations, guests and users between 24 and 48 hours
                        after you ask, unless you cancel. This can&apos;t be undone.
                    </Typography>
                    <FormField
                        label='Reason (optional)'
                        Icon={EditNoteOutlined}
                        multiline
                        minRows={2}
                        maxRows={6}
                        placeholder='What could we have done better?'
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        helperText={<CountedHelperText length={reason.length} maximum={MAX_DELETION_REASON_LENGTH}>It helps us to do better.</CountedHelperText>}
                        slotProps={{htmlInput: {maxLength: MAX_DELETION_REASON_LENGTH}}}
                    />
                    <Button variant='outlined' color='error' startIcon={<DeleteForeverOutlined />} onClick={() => setAsking(true)} sx={buttonSx}>
                        Request deletion
                    </Button>
                </Stack>
            )}
            <ConfirmDialog
                open={asking}
                title={`Request the deletion of ${name}?`}
                confirmLabel={request.isPending ? 'Sending...' : 'Request deletion'}
                busy={request.isPending}
                error={toShownError(request.error, 'request-deletion')}
                onClose={handleClose}
                onConfirm={handleRequest}
            >
                Your whole team loses access once it is deleted. You have at least 24 hours to change your mind on this page.
            </ConfirmDialog>
        </SettingsPanel>
    );
}

export default OrganizationDeletionCard;
