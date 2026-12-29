import {useState} from 'react';
import {Box, Button, DialogActions, InputAdornment} from '@mui/material';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import SubjectOutlined from '@mui/icons-material/SubjectOutlined';
import MarkEmailReadOutlined from '@mui/icons-material/MarkEmailReadOutlined';
import NotesOutlined from '@mui/icons-material/NotesOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import CopyButton from '@modules/app/components/CopyButton';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import {welcomeMailto, welcomeMessage} from '@modules/administration/utils/welcomeMessage';
import type {WelcomeRecipient} from '@modules/administration/types';
import {getErrorMessage} from '@modules/app/utils/errorMessages';
import {useMarkWelcomeSent} from '@/hooks/administration.hooks';
import {formButtonSx, wordsOnlyWhenTightSx} from '@utils/mui/formButtonSx';

const copyAtEnd = (label: string, value: string) => <InputAdornment position='end'><CopyButton value={value} label={label} /></InputAdornment>;

interface WelcomeMessageDialogProps {
    recipient: WelcomeRecipient;
    onClose: () => void;
    /** The admin says that the message went out, and it is saved. */
    onSent: () => void;
}

function WelcomeMessageDialog({recipient, onClose, onSent}: WelcomeMessageDialogProps) {
    const initial = welcomeMessage(recipient);
    const [subject, setSubject] = useState(initial.subject);
    const [message, setMessage] = useState(initial.message);
    const [showsResult, setShowsResult] = useState(true);
    const markSent = useMarkWelcomeSent();
    const {emailSent, isWelcomed} = recipient;

    return (
        <FormDialog open title={`Send ${recipient.firstName} a welcome message`}
            maxWidth={560}
            description={isWelcomed ? 'You marked this message as sent. You can send it again.' : 'Send this message yourself using your email app, then mark it as sent.'}
            busy={markSent.isPending} error={markSent.error && getErrorMessage(markSent.error)}
            avatar={<EmailOutlined sx={{color: 'primary.light'}} />} onClose={onClose} onSubmit={() => undefined}
            actions={(
                <DialogActions sx={{px: 2, pt: 1.5, pb: 1, flexDirection: 'column', alignItems: 'stretch',
                    borderTop: 1, borderColor: 'borderPrimary', '& > :not(style) ~ :not(style)': {ml: 0}}}>
                    <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1,
                        '& .MuiButton-root': {...formButtonSx, ...wordsOnlyWhenTightSx, px: 1, minWidth: 0}}}>
                        <CopyButton value={subject + '\r\n\r\n' + message} label='Copy text' showLabel />
                        <Button component='a' href={welcomeMailto(recipient.email, subject, message)} variant='outlined' startIcon={<EmailOutlined />}>
                            Open in email
                        </Button>
                    </Box>
                    {!isWelcomed && (
                        <Button type='button' variant='contained' startIcon={<MarkEmailReadOutlined />} disabled={markSent.isPending}
                            onClick={() => markSent.mutate(recipient.organizationId, {onSuccess: onSent})} sx={{...formButtonSx, mt: 1}}>
                            Mark as sent
                        </Button>
                    )}
                    <Button type='button' disabled={markSent.isPending} onClick={onClose}
                        sx={{...formButtonSx, mt: 0.5, color: 'text.secondary', alignSelf: 'center'}}>
                        {isWelcomed ? 'Close' : 'Not now'}
                    </Button>
                </DialogActions>
            )}>
            {emailSent !== undefined && showsResult && (
                <AppBanner severity={emailSent ? 'success' : 'warning'} closeText='Dismiss message' onClose={() => setShowsResult(false)} sx={{py: 0.5,
                    '& .MuiAlert-message': {fontSize: '0.875rem', fontWeight: 500}}}>
                    {emailSent ? `${recipient.organization} is approved. The password email is on its way.`
                        : `${recipient.organization} is approved, but the email was not sent. Send it again from the menu under Customers.`}
                </AppBanner>
            )}
            <FormField label='To' Icon={EmailOutlined} value={recipient.email} slotProps={{
                htmlInput: {readOnly: true}, input: {endAdornment: copyAtEnd('Copy email address', recipient.email)},
            }} />
            <FormField label='Subject' Icon={SubjectOutlined} value={subject} onChange={event => setSubject(event.target.value)}
                slotProps={{input: {endAdornment: copyAtEnd('Copy subject', subject)}}} />
            <FormField label='Message' Icon={NotesOutlined} value={message} onChange={event => setMessage(event.target.value)} multiline minRows={8} />
        </FormDialog>
    );
}

export default WelcomeMessageDialog;
