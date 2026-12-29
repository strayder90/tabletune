import {useState} from 'react';
import {Box, Button, DialogActions} from '@mui/material';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import SubjectOutlined from '@mui/icons-material/SubjectOutlined';
import NotesOutlined from '@mui/icons-material/NotesOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import CopyButton from '@modules/app/components/CopyButton';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import {welcomeMailto, welcomeMessage} from '@modules/administration/utils/welcomeMessage';
import type {WelcomeRecipient} from '@modules/administration/types';
import {formButtonSx, wordsOnlyWhenTightSx} from '@utils/mui/formButtonSx';

function WelcomeMessageDialog({recipient, onClose}: {recipient: WelcomeRecipient; onClose: () => void}) {
    const initial = welcomeMessage(recipient);
    const [subject, setSubject] = useState(initial.subject);
    const [message, setMessage] = useState(initial.message);
    const {emailSent} = recipient;

    return (
        <FormDialog open title={`Send ${recipient.firstName} a welcome message`}
            maxWidth={560}
            description='Send this message yourself using your email app.'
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
                    <Button type='button' onClick={onClose} sx={{...formButtonSx, mt: 0.5, color: 'text.secondary', alignSelf: 'center'}}>
                        Not now
                    </Button>
                </DialogActions>
            )}>
            {emailSent !== undefined && (
                <AppBanner severity={emailSent ? 'success' : 'warning'} sx={{py: 0.5,
                    '& .MuiAlert-message': {fontSize: '0.875rem', fontWeight: 500}}}>
                    {emailSent ? `${recipient.organization} is approved. The password email is on its way.`
                        : `${recipient.organization} is approved, but the email was not sent. Send it again from the menu under Customers.`}
                </AppBanner>
            )}
            <FormField label='To' Icon={EmailOutlined} value={recipient.email} slotProps={{htmlInput: {readOnly: true}}} />
            <FormField label='Subject' Icon={SubjectOutlined} value={subject} onChange={event => setSubject(event.target.value)} />
            <FormField label='Message' Icon={NotesOutlined} value={message} onChange={event => setMessage(event.target.value)} multiline minRows={8} />
        </FormDialog>
    );
}

export default WelcomeMessageDialog;
