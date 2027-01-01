import {useForm, useWatch} from 'react-hook-form';
import {Link} from '@mui/material';
import AccountCircleOutlined from '@mui/icons-material/AccountCircleOutlined';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import ContactMailOutlined from '@mui/icons-material/ContactMailOutlined';
import DevicesOutlined from '@mui/icons-material/DevicesOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import SendRounded from '@mui/icons-material/SendRounded';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import CopyButton from '@modules/app/components/CopyButton';
import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import CountedHelperText from '@modules/settings/components/CountedHelperText';
import SupportTopicPicker from '@modules/settings/components/SupportTopicPicker';
import {resolveRoleLabel} from '@modules/settings/constants/accountLabels';
import {MAX_SUPPORT_TEXT_LENGTH, SUPPORT_DOMAIN, SUPPORT_EMAIL, SUPPORT_MAILBOX, supportMailto, SUPPORT_TOPICS} from '@modules/settings/constants/support';
import {supportMessageSchema} from '@modules/settings/forms/supportMessageSchema';
import type {SupportMessageFormValues} from '@modules/settings/forms/supportMessageSchema';
import type {BillingPlan} from '@modules/settings/types';
import {describePrice} from '@modules/settings/utils/billing';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {useSendSupportMessage} from '@/hooks/support.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useUser} from '@/hooks/users.hooks';
import type {BillingPeriod} from '@/types/firestore';
import {describeDevice} from '@/utils/device';
import {toShownLogin} from '@/utils/teamLogin';
import {zodResolver} from '@utils/zodResolver';
import {toShownError} from '@utils/errors/appError';

interface SupportMessageDialogProps {
    open: boolean;
    /** The page that was open before, which is usually the one the message is about. */
    page: string | null;
    /** The plan the message begins with. Only counts when the form is mounted. */
    plan?: BillingPlan;
    period: BillingPeriod;
    /** For a page that is not about support: the message begins as a Question with this example, and the address stands below it. */
    questionExample?: string;
    onClose: () => void;
    onSent: () => void;
}

const EMPTY: SupportMessageFormValues = {topic: 'problem', text: '', contact: ''};

/** Keep it mounted while it is closed: a message that was not sent yet is still there on the next opening. */
function SupportMessageDialog({open, page, plan, period, questionExample, onClose, onSent}: SupportMessageDialogProps) {
    const login = useAppSelector(selectUser);
    const {data: profile} = useUser(login?.uid);
    const {name: venueName} = useActiveVenue();
    const send = useSendSupportMessage();
    const account = login?.email ?? '';
    const empty: SupportMessageFormValues = questionExample ? {...EMPTY, topic: 'question'} : EMPTY;
    const {register, handleSubmit, control, reset, formState: {errors}} = useForm<SupportMessageFormValues>({
        resolver: zodResolver(supportMessageSchema),
        defaultValues: plan ? {...EMPTY, topic: 'question', text: `We would like the ${plan.name} plan (${describePrice(plan, period)}).`} : empty,
    });
    const [topic, text] = useWatch({control, name: ['topic', 'text']});
    const busy = send.isPending;
    const device = describeDevice();
    const appVersion = import.meta.env.VITE_APP_VERSION || null;

    const handleClose = () => {
        if (busy) return;

        send.reset();
        onClose();
    };

    const submit = (values: SupportMessageFormValues) => send.mutate({...values, venueName: venueName ?? null, page, device, appVersion}, {
        onSuccess: () => {
            reset(empty);
            onSent();
        },
    });

    return (
        <FormDialog
            open={open}
            title='Send a message'
            description='Tell us what you need. We read every message.'
            avatar={<GradientAvatar><SupportAgentOutlined /></GradientAvatar>}
            maxWidth={520}
            busy={busy}
            closeDisabled={busy}
            error={toShownError(send.error, 'create-support')}
            onClose={handleClose}
            onSubmit={handleSubmit(submit)}
            actions={(
                <EntityFormActions
                    editing={false}
                    submitting={busy}
                    saveDisabled={busy}
                    submit={{label: 'Send message', busyLabel: 'Sending...', Icon: SendRounded}}
                    onClose={handleClose}
                />
            )}
        >
            <SupportTopicPicker value={topic} disabled={busy} field={register('topic')} />
            <FormField
                label={SUPPORT_TOPICS[topic].question}
                Icon={EditNoteOutlined}
                required
                multiline
                placeholder={(topic === 'question' && questionExample) || SUPPORT_TOPICS[topic].example}
                minRows={4}
                maxRows={8}
                disabled={busy}
                {...register('text')}
                error={Boolean(errors.text)}
                helperText={(
                    <CountedHelperText length={text.length} maximum={MAX_SUPPORT_TEXT_LENGTH}>
                        {errors.text?.message ?? 'Please leave out private guest details.'}
                    </CountedHelperText>
                )}
                slotProps={{htmlInput: {maxLength: MAX_SUPPORT_TEXT_LENGTH}}}
            />
            <FormField
                label='How can we reach you?'
                Icon={ContactMailOutlined}
                required
                type='email'
                placeholder='name@gmail.com'
                disabled={busy}
                {...register('contact')}
                error={Boolean(errors.contact)}
                helperText={errors.contact?.message ?? 'We answer by email. Use an address that you check.'}
            />
            <DetailSection divided title='Sent with your message' Icon={InfoOutlined}>
                <DetailRow label='Account' Icon={AccountCircleOutlined}>{toShownLogin(account)}</DetailRow>
                <DetailRow label='Venue' Icon={ApartmentRounded}>{[venueName, resolveRoleLabel(profile?.role)].filter(Boolean).join(' · ')}</DetailRow>
                {page && <DetailRow label='Page before' Icon={ArticleOutlined}>{page}</DetailRow>}
                <DetailRow label='Device' Icon={DevicesOutlined}>{[device, appVersion].filter(Boolean).join(' · ')}</DetailRow>
            </DetailSection>
            {questionExample && (
                // Not an alert: nothing is wrong, and a screen reader should not interrupt for it.
                <AppBanner severity='warning' role='note' icon={<EmailOutlined />} action={<CopyButton value={SUPPORT_EMAIL} label='Copy email' color='warning.main' />}
                    sx={{alignItems: 'center', '& .MuiAlert-message': {flex: 1, minWidth: 0}, '& .MuiAlert-icon': {mr: 1}, '& .MuiAlert-action': {pt: 0, pl: 1}}}>
                    You can also email us:{' '}
                    <Link href={supportMailto('TableTune support')} color='warning.main' sx={{display: 'block', fontWeight: 700, overflowWrap: 'anywhere', textDecorationColor: 'currentColor'}}>
                        {SUPPORT_MAILBOX}<wbr />@{SUPPORT_DOMAIN}
                    </Link>
                </AppBanner>
            )}
        </FormDialog>
    );
}

export default SupportMessageDialog;
