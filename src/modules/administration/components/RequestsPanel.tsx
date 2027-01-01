import {useEffect, useRef} from 'react';
import type {ReactNode} from 'react';
import {Box, Button, Stack, Typography, useTheme} from '@mui/material';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import EuroRounded from '@mui/icons-material/EuroRounded';
import HourglassBottomRounded from '@mui/icons-material/HourglassBottomRounded';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import {useSearchParams} from 'react-router-dom';

import AnswerButtons from '@modules/administration/components/AnswerButtons';
import type {AskForAction, Customer} from '@modules/administration/types';
import type {RequestSection} from '@modules/administration/utils/attention';
import {formatPlanPrice, getPlan} from '@modules/administration/utils/customers';
import {formatSent} from '@modules/administration/utils/formatSent';
import CardFrame from '@modules/app/components/CardFrame';
import CardMeta from '@modules/app/components/CardMeta';
import DataTable from '@modules/app/components/DataTable';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import StatusPill from '@modules/app/components/StatusPill';
import type {RegistrationRequest} from '@/types/firestore';
import {formatDateTime} from '@/utils/date-utils';
import {getDeletionWindow} from '@/utils/organizationDeletion';
import {formButtonSx} from '@utils/mui/formButtonSx';

interface RequestsPanelProps {
    isPhone: boolean;
    requests: readonly RegistrationRequest[];
    planRequests: readonly Customer[];
    deletionRequests: readonly Customer[];
    onApprove: (request: RegistrationRequest) => void;
    onDecline: (request: RegistrationRequest) => void;
    onOpenPlan: (customer: Customer) => void;
    onAction: AskForAction;
}

/** `name` is how a link from the Overview asks for this part: it then stands on top and has the focus. */
function Section({name, title, children}: {name: RequestSection; title: string; children: ReactNode}) {
    const heading = useRef<HTMLHeadingElement>(null);
    const isAsked = useSearchParams()[0].get('show') === name;

    useEffect(() => {
        if (!isAsked) return;
        heading.current?.focus({preventScroll: true});
        heading.current?.scrollIntoView({block: 'start'});
    }, [isAsked]);

    return (
        <Box component='section'>
            <Typography ref={heading} tabIndex={-1} component='h2' sx={{outline: 'none', color: isAsked ? 'primary.light' : undefined, scrollMarginTop: 8, fontSize: '1rem', fontWeight: 700, mb: 1.25}}>{title}</Typography>
            {children}
        </Box>
    );
}

function CardTitle({children}: {children: ReactNode}) {
    return <Typography sx={{fontWeight: 700, fontSize: '1.1rem', minWidth: 0, overflowWrap: 'anywhere'}}>{children}</Typography>;
}

function NewOrganizations({isPhone, requests, onApprove, onDecline}: Pick<RequestsPanelProps, 'isPhone' | 'requests' | 'onApprove' | 'onDecline'>) {
    const {palette} = useTheme();
    const contact = ({firstName, lastName}: RegistrationRequest) => `${firstName} ${lastName}`;
    const answer = (request: RegistrationRequest) => (
        <AnswerButtons
            name={request.organization}
            acceptLabel='Approve'
            fullWidth={isPhone}
            onDecline={() => onDecline(request)}
            onAccept={() => onApprove(request)}
        />
    );

    if (!isPhone) {
        return (
            <DataTable
                rows={requests}
                getRowKey={({id}) => id}
                getRowColor={() => palette.primary.main}
                columns={[
                    {label: 'Organization', render: ({organization}) => organization},
                    {label: 'Contact', Icon: PersonOutlined, render: contact},
                    {label: 'Email', Icon: EmailOutlined, copyable: true, render: ({email}) => email},
                    {label: 'Sent', Icon: ScheduleRounded, from: 'md', render: ({createdAt}) => formatSent(createdAt)},
                    {label: 'Answer', render: answer},
                ]}
            />
        );
    }

    return (
        <Stack spacing={1.5}>
            {requests.map((request) => (
                <CardFrame key={request.id} accentColor={palette.primary.main}>
                    <CardTitle>{request.organization}</CardTitle>
                    <Stack spacing={0.75}>
                        <CardMeta Icon={PersonOutlined}>{contact(request)}</CardMeta>
                        <CardMeta Icon={EmailOutlined}>{request.email}</CardMeta>
                        <CardMeta Icon={ScheduleRounded}>{formatSent(request.createdAt)}</CardMeta>
                    </Stack>
                    {answer(request)}
                </CardFrame>
            ))}
        </Stack>
    );
}

function ChosenPlans({isPhone, planRequests, onOpenPlan, onAction}: Pick<RequestsPanelProps, 'isPhone' | 'planRequests' | 'onOpenPlan' | 'onAction'>) {
    const {palette} = useTheme();
    const planPill = ({organization: {requestedPlan}}: Customer) => requestedPlan
        && <StatusPill label={getPlan(requestedPlan).name} color={palette.beige.main} Icon={WorkspacePremiumOutlined} />;
    const price = ({organization: {requestedPlan, billingPeriod}}: Customer) => requestedPlan && formatPlanPrice(requestedPlan, billingPeriod);
    const answer = (customer: Customer) => (
        <AnswerButtons
            name={customer.organization.name}
            acceptLabel='Activate'
            fullWidth={isPhone}
            onDecline={() => onAction(customer, 'declinePlan')}
            onAccept={() => onAction(customer, 'activate')}
        />
    );

    if (!isPhone) {
        return (
            <DataTable
                rows={planRequests}
                onRowClick={onOpenPlan}
                getRowKey={({organization}) => organization.id}
                getRowColor={() => palette.beige.main}
                columns={[
                    {label: 'Organization', render: ({organization}) => organization.name},
                    {label: 'Plan', render: planPill},
                    {label: 'Price', from: 'md', render: price},
                    {label: 'Message', from: 'lg', render: ({organization: {planMessage}}) => planMessage
                        && <Typography variant='body2' noWrap sx={{maxWidth: 210, display: 'inline-block'}}>{planMessage}</Typography>},
                    {label: 'Access now', Icon: HourglassBottomRounded, render: ({accessLabel}) => accessLabel},
                    {label: 'Sent', Icon: ScheduleRounded, from: 'md', render: ({organization}) => formatSent(organization.planRequestedAt)},
                    {label: 'Answer', render: answer},
                ]}
            />
        );
    }

    return (
        <Stack spacing={1.5}>
            {planRequests.map((customer) => (
                <CardFrame key={customer.organization.id} accentColor={palette.beige.main} onClick={() => onOpenPlan(customer)}>
                    <Stack direction='row' spacing={1} sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                        <CardTitle>{customer.organization.name}</CardTitle>
                        {planPill(customer)}
                    </Stack>
                    {customer.organization.planMessage && (
                        <Typography variant='body2' sx={{
                            display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 3, overflow: 'hidden', overflowWrap: 'anywhere',
                        }}>
                            {customer.organization.planMessage}
                        </Typography>
                    )}
                    <Stack spacing={0.75}>
                        <CardMeta Icon={EuroRounded}>{price(customer)}</CardMeta>
                        <CardMeta Icon={HourglassBottomRounded}>{customer.accessLabel}</CardMeta>
                        <CardMeta Icon={ScheduleRounded}>{formatSent(customer.organization.planRequestedAt)}</CardMeta>
                    </Stack>
                    {answer(customer)}
                </CardFrame>
            ))}
        </Stack>
    );
}

function Deletions({isPhone, deletionRequests, onAction}: Pick<RequestsPanelProps, 'isPhone' | 'deletionRequests' | 'onAction'>) {
    const {palette} = useTheme();
    // The owner was promised this long to change their mind.
    const deleteFrom = ({organization: {deletionRequestedAt}}: Customer) => formatDateTime(getDeletionWindow(deletionRequestedAt!).from);
    const reason = ({organization: {deletionReason}}: Customer) => deletionReason
        && <Typography variant='body2' sx={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{deletionReason}</Typography>;
    const answer = (customer: Customer) => (
        <Button variant='outlined' color='error' startIcon={<DeleteOutlined />} aria-label={`Delete ${customer.organization.name}`}
            onClick={() => onAction(customer, 'delete')} sx={{...formButtonSx, px: 1.25}}>
            Delete
        </Button>
    );

    if (!isPhone) {
        return (
            <DataTable
                rows={deletionRequests}
                getRowKey={({organization}) => organization.id}
                getRowColor={() => palette.error.main}
                columns={[
                    {label: 'Organization', render: ({organization}) => organization.name},
                    {label: 'Reason', from: 'md', render: reason},
                    {label: 'Sent', Icon: ScheduleRounded, from: 'md', render: ({organization}) => formatSent(organization.deletionRequestedAt!)},
                    {label: 'Delete from', Icon: HourglassBottomRounded, render: deleteFrom},
                    {label: 'Answer', render: answer},
                ]}
            />
        );
    }

    return (
        <Stack spacing={1.5}>
            {deletionRequests.map((customer) => (
                <CardFrame key={customer.organization.id} accentColor={palette.error.main}>
                    <CardTitle>{customer.organization.name}</CardTitle>
                    {reason(customer)}
                    <Stack spacing={0.75}>
                        <CardMeta Icon={ScheduleRounded}>{formatSent(customer.organization.deletionRequestedAt!)}</CardMeta>
                        <CardMeta Icon={HourglassBottomRounded}>Delete from {deleteFrom(customer)}</CardMeta>
                    </Stack>
                    {answer(customer)}
                </CardFrame>
            ))}
        </Stack>
    );
}

/** Everything that waits for an answer from the admin of TableTune. */
function RequestsPanel({isPhone, requests, planRequests, deletionRequests, onApprove, onDecline, onOpenPlan, onAction}: RequestsPanelProps) {
    if (requests.length + planRequests.length + deletionRequests.length === 0) {
        return (
            <Box sx={{py: 8}}>
                <EmptyListMessage
                    icon={<InboxOutlined sx={{fontSize: 48, color: 'textMuted'}} />}
                    title='No open requests'
                    description='New organizations, chosen plans and deletion requests appear here.'
                />
            </Box>
        );
    }

    return (
        <Stack spacing={3.5}>
            {requests.length > 0 && (
                <Section name='registrations' title='New organizations'>
                    <NewOrganizations isPhone={isPhone} requests={requests} onApprove={onApprove} onDecline={onDecline} />
                </Section>
            )}
            {planRequests.length > 0 && (
                <Section name='plans' title='Chosen plans'>
                    <ChosenPlans isPhone={isPhone} planRequests={planRequests} onOpenPlan={onOpenPlan} onAction={onAction} />
                </Section>
            )}
            {deletionRequests.length > 0 && (
                <Section name='deletions' title='Deletion requests'>
                    <Deletions isPhone={isPhone} deletionRequests={deletionRequests} onAction={onAction} />
                </Section>
            )}
        </Stack>
    );
}

export default RequestsPanel;
