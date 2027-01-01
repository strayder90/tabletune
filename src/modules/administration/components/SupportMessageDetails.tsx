import {Button, Stack, Typography} from '@mui/material';
import AccountCircleOutlined from '@mui/icons-material/AccountCircleOutlined';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContactMailOutlined from '@mui/icons-material/ContactMailOutlined';
import DevicesOutlined from '@mui/icons-material/DevicesOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import ReplyRounded from '@mui/icons-material/ReplyRounded';

import SupportTopicPill from '@modules/administration/components/SupportTopicPill';
import {formatSent} from '@modules/administration/utils/formatSent';
import {getAnswerLink} from '@modules/administration/utils/supportMessages';
import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import {resolveRoleLabel} from '@modules/settings/constants/accountLabels';
import type {SupportMessage} from '@/types/firestore';
import {toShownLogin} from '@/utils/teamLogin';
import {formButtonSx, wordsOnlyWhenTightSx} from '@utils/mui/formButtonSx';
import type {ShownError} from '@utils/errors/types';

interface SupportMessageDetailsProps {
    open: boolean;
    message: SupportMessage;
    /** Missing for an organization from before there were records. */
    organizationName: string | undefined;
    busy: boolean;
    error: ShownError | null;
    onClose: () => void;
    onStatusChange: (status: SupportMessage['status']) => void;
    onDelete: () => void;
}

const buttonSx = {...formButtonSx, ...wordsOnlyWhenTightSx, px: 1.5};

function getInitials(name: string): string {
    return name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase();
}

function SupportMessageDetails({open, message, organizationName, busy, error, onClose, onStatusChange, onDelete}: SupportMessageDetailsProps) {
    const {topic, text, contact, senderName, account, role, venueName, page, device, appVersion, status, createdAt} = message;
    const isDone = status === 'done';

    return (
        <DetailsDialog
            open={open}
            title={senderName}
            detail={[venueName, formatSent(createdAt)].filter(Boolean).join(' · ')}
            avatar={<GradientAvatar>{getInitials(senderName)}</GradientAvatar>}
            busy={busy}
            onClose={onClose}
            actions={(
                <>
                    <Button variant='outlined' color='error' disabled={busy} onClick={onDelete} sx={{...buttonSx, mr: 'auto'}}>Delete</Button>
                    <Button
                        variant='outlined'
                        startIcon={isDone ? <ReplayRounded /> : <CheckRounded />}
                        disabled={busy}
                        onClick={() => onStatusChange(isDone ? 'new' : 'done')}
                        sx={{...buttonSx, color: 'text.primary', borderColor: 'borderLight'}}
                    >
                        {isDone ? 'Open again' : 'Mark as done'}
                    </Button>
                    <Button variant='outlined' startIcon={<ReplyRounded />} href={getAnswerLink(contact)} sx={buttonSx}>Answer</Button>
                </>
            )}
        >
            {error && <ErrorBanner error={error} />}
            <DetailSection title='Message' Icon={EditNoteOutlined}>
                <Stack spacing={1} sx={{py: 0.5, alignItems: 'flex-start'}}>
                    <SupportTopicPill topic={topic} />
                    <Typography variant='body2' sx={{lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{text}</Typography>
                </Stack>
            </DetailSection>
            <DetailSection divided title='From' Icon={PersonOutlined}>
                <DetailRow label='Reach at' Icon={ContactMailOutlined}>{contact}</DetailRow>
                <DetailRow label='Account' Icon={AccountCircleOutlined}>{toShownLogin(account)}</DetailRow>
                <DetailRow label='Role' Icon={BadgeOutlined}>{resolveRoleLabel(role)}</DetailRow>
                <DetailRow label='Organization' Icon={ApartmentRounded}>{organizationName ?? '—'}</DetailRow>
                {page && <DetailRow label='Page before' Icon={ArticleOutlined}>{page}</DetailRow>}
                <DetailRow label='Device' Icon={DevicesOutlined}>{[device, appVersion].filter(Boolean).join(' · ')}</DetailRow>
            </DetailSection>
        </DetailsDialog>
    );
}

export default SupportMessageDetails;
