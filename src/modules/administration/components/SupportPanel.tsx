import {useState} from 'react';
import {useLocation, useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {Box, Button, ButtonBase, Chip, Stack, Typography, useTheme} from '@mui/material';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';

import FilterCard from '@modules/administration/components/FilterCard';
import SupportMessageDetails from '@modules/administration/components/SupportMessageDetails';
import SupportTopicPill from '@modules/administration/components/SupportTopicPill';
import {formatSent} from '@modules/administration/utils/formatSent';
import {filterSupportMessages} from '@modules/administration/utils/supportMessages';
import CardFrame from '@modules/app/components/CardFrame';
import CardMeta from '@modules/app/components/CardMeta';
import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import DataTable from '@modules/app/components/DataTable';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {useCloseRouteDialog} from '@modules/app/components/RouteHistoryProvider';
import SearchInput from '@modules/app/components/SearchInput';
import StatusPill from '@modules/app/components/StatusPill';
import type {Notice} from '@modules/app/types';
import {resolveRoleLabel} from '@modules/settings/constants/accountLabels';
import {SUPPORT_TOPICS} from '@modules/settings/constants/support';
import {useChangeSupportMessage, useNewSupportCounts, useSupportMessage, useSupportMessages} from '@/hooks/support.hooks';
import type {SupportMessageChange} from '@/hooks/support.hooks';
import {useLastShown} from '@/hooks/useLastShown';
import type {Organization, SupportMessage, SupportTopic} from '@/types/firestore';
import {toLoadError, toShownError} from '@utils/errors/appError';

/** How many messages are read at once. */
const STEP = 20;
/** The database can't search in a text, so a search reads this many and looks through them here. */
const SEARCHED = 500;
/** Right after a deployment. The list listens again every half minute. */
const INDEX_NOT_READY = 'The database is still building the index for this list. That can take a few minutes. The list then opens by itself.';
const TOPICS = Object.keys(SUPPORT_TOPICS) as SupportTopic[];

const NOTICES: Record<SupportMessageChange, string> = {
    done: 'The message is marked as done.',
    new: 'The message is open again.',
    delete: 'The message is deleted.',
};

interface SupportPanelProps {
    isPhone: boolean;
    organizations: readonly Organization[];
    onNotice: (notice: Notice | undefined) => void;
}

/** What people wrote with the form under Contact Support. It loads on its own, so the other tabs don't depend on it. */
function SupportPanel({isPhone, organizations, onNotice}: SupportPanelProps) {
    const {palette} = useTheme();
    const navigate = useNavigate();
    const {messageId} = useParams<{messageId: string}>();
    const {search: address} = useLocation();
    const closeDetails = useCloseRouteDialog(`/administration/support${address}`);
    const [params, setParams] = useSearchParams();
    const isOnlyNew = params.get('status') === 'new';
    const change = useChangeSupportMessage();
    const [topic, setTopic] = useState<SupportTopic | null>(null);
    const [search, setSearch] = useState('');
    const [shownCount, setShownCount] = useState(STEP);
    const isSearching = search.trim() !== '';
    // One more than shown tells whether there are more.
    const {data, error: listError, isPlaceholderData, refetch} = useSupportMessages(topic, isSearching ? SEARCHED : shownCount + 1);
    const {data: newCounts} = useNewSupportCounts();
    const [isDeleting, setDeleting] = useState(false);

    const found = filterSupportMessages(data ?? [], search, organizations).filter(({status}) => !isOnlyNew || status === 'new');
    const messages = found.slice(0, shownCount);
    const listed = messages.find(({id}) => id === messageId);
    const {data: unlisted} = useSupportMessage(listed ? undefined : messageId);
    const viewed = messageId ? listed ?? unlisted ?? undefined : undefined;
    // A deleted message leaves the list before its window has closed.
    const lastViewed = useLastShown(viewed);
    const error = toShownError(change.error, 'change-support');

    const openDetails = ({id}: SupportMessage) => {
        change.reset();
        onNotice(undefined);
        navigate(`/administration/support/${id}/details${address}`);
    };

    const handleChange = (kind: SupportMessageChange) => {
        if (!lastViewed) return;

        onNotice(undefined);
        change.mutate({messageId: lastViewed.id, change: kind}, {
            onSuccess: () => {
                setDeleting(false);
                closeDetails();
                onNotice({severity: 'success', text: NOTICES[kind]});
            },
        });
    };

    const statusPill = ({status}: SupportMessage) => (
        <StatusPill label={status === 'new' ? 'New' : 'Done'} color={status === 'new' ? palette.primary.main : palette.success.main} />
    );
    const topicColor = (value: SupportTopic) => palette[SUPPORT_TOPICS[value].color].main;

    return (
        <Stack spacing={2}>
            <Box role='group' aria-label='Topics' sx={{display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: {xs: 1, sm: 1.5}}}>
                {TOPICS.map((value) => (
                    <FilterCard
                        key={value}
                        label={SUPPORT_TOPICS[value].label}
                        value={newCounts?.[value] ?? '—'}
                        description='To answer'
                        icon={SUPPORT_TOPICS[value].Icon}
                        color={topicColor(value)}
                        selected={topic === value}
                        onClick={() => {
                            setTopic(topic === value ? null : value);
                            setShownCount(STEP);
                        }}
                    />
                ))}
            </Box>
            <SearchInput
                fullWidth
                value={search}
                onChange={(value) => {
                    setSearch(value);
                    setShownCount(STEP);
                }}
                placeholder='Search for messages or people'
            />
            {isOnlyNew && (
                <Chip color='primary' variant='outlined' label='Only new messages' onDelete={() => setParams({})}
                    sx={{alignSelf: 'flex-start', height: 36, '& .MuiChip-label': {color: 'text.primary'}}} />
            )}
            {!data || (isSearching && isPlaceholderData && messages.length === 0) ? (
                listError ? (
                    <ErrorState
                        error={toLoadError(listError, 'load-support')}
                        description={listError.code === 'missing-index' ? INDEX_NOT_READY : undefined}
                        onRetry={() => { void refetch(); }}
                    />
                ) : <LoadingSpinner />
            ) : messages.length === 0 ? (
                <Box sx={{py: 8}}>
                    <EmptyListMessage
                        icon={<SupportAgentOutlined sx={{fontSize: 48, color: 'textMuted'}} />}
                        title={isSearching ? 'No messages found' : isOnlyNew ? 'No new messages' : 'No messages yet'}
                        description={isSearching
                            ? 'Try another search or topic.'
                            : isOnlyNew ? 'Everything is answered.'
                            : `What people send ${topic ? `as “${SUPPORT_TOPICS[topic].label}” ` : ''}under Contact Support appears here.`}
                    />
                </Box>
            ) : isPhone ? (
                <Stack spacing={1.5}>
                    {messages.map((message) => (
                        <CardFrame key={message.id} asButton accentColor={topicColor(message.topic)} onClick={() => openDetails(message)}>
                            <Stack direction='row' spacing={1} sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                                <Typography
                                    sx={{fontWeight: 600, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'}}
                                >
                                    {message.text}
                                </Typography>
                                {statusPill(message)}
                            </Stack>
                            <Stack spacing={0.75} sx={{alignItems: 'flex-start'}}>
                                {!topic && <SupportTopicPill topic={message.topic} />}
                                <CardMeta Icon={PersonOutlined}>{`${message.senderName} · ${resolveRoleLabel(message.role)}`}</CardMeta>
                                {message.venueName && <CardMeta Icon={StorefrontOutlined}>{message.venueName}</CardMeta>}
                                <CardMeta Icon={ScheduleRounded}>{formatSent(message.createdAt)}</CardMeta>
                            </Stack>
                        </CardFrame>
                    ))}
                </Stack>
            ) : (
                <DataTable
                    rows={messages}
                    getRowKey={({id}) => id}
                    onRowClick={openDetails}
                    getRowColor={(message) => topicColor(message.topic)}
                    columns={[
                        {
                            label: 'Message',
                            // A button, so the row also opens with the keyboard. The click itself is the one of the row.
                            render: ({text}) => (
                                <ButtonBase sx={{minHeight: 44, borderRadius: 1, '&.Mui-focusVisible': {outline: '2px solid', outlineColor: 'primary.light'}}}>
                                    <Typography variant='body2' noWrap sx={{maxWidth: {sm: 160, md: 240, lg: 340}}}>{text}</Typography>
                                </ButtonBase>
                            ),
                        },
                        {label: 'Topic', render: (message) => <SupportTopicPill topic={message.topic} />},
                        {label: 'From', Icon: PersonOutlined, render: ({senderName}) => senderName},
                        {label: 'Venue', Icon: StorefrontOutlined, from: 'md', render: ({venueName}) => venueName},
                        {label: 'Sent', Icon: ScheduleRounded, from: 'md', render: ({createdAt}) => formatSent(createdAt)},
                        {label: 'Status', render: statusPill},
                    ]}
                />
            )}
            {found.length > shownCount && (
                <Button
                    variant='outlined'
                    loading={isPlaceholderData}
                    onClick={() => setShownCount(shownCount + STEP)}
                    sx={{alignSelf: 'center', minHeight: 44, px: 3, textTransform: 'none'}}
                >
                    Load more
                </Button>
            )}
            {isSearching && data?.length === SEARCHED && (
                <Typography variant='caption' sx={{textAlign: 'center', color: 'text.secondary'}}>
                    {`The search looks through ${SEARCHED} messages: the open ones first, then the latest.`}
                </Typography>
            )}
            {lastViewed && (
                <SupportMessageDetails
                    open={Boolean(viewed)}
                    message={lastViewed}
                    organizationName={organizations.find(({id}) => id === lastViewed.organizationId)?.name}
                    busy={change.isPending}
                    error={isDeleting ? null : error}
                    onClose={closeDetails}
                    onStatusChange={handleChange}
                    onDelete={() => {
                        change.reset();
                        setDeleting(true);
                    }}
                />
            )}
            {lastViewed && (
                <ConfirmDeleteDialog
                    open={isDeleting}
                    title='Delete this message?'
                    deleting={change.isPending}
                    error={error}
                    onClose={() => {
                        change.reset();
                        setDeleting(false);
                    }}
                    onConfirm={() => handleChange('delete')}
                >
                    {`The message of ${lastViewed.senderName} is gone for good.`}
                </ConfirmDeleteDialog>
            )}
        </Stack>
    );
}

export default SupportPanel;
