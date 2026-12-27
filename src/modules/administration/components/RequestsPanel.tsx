import type {ReactNode} from 'react';
import {Box, Stack, Typography, useTheme} from '@mui/material';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import HourglassBottomRounded from '@mui/icons-material/HourglassBottomRounded';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import AnswerButtons from '@modules/administration/components/AnswerButtons';
import type {AskForAction, Customer} from '@modules/administration/types';
import {formatPlanPrice, getPlan} from '@modules/administration/utils/customers';
import {formatSent} from '@modules/administration/utils/formatSent';
import CardFrame from '@modules/app/components/CardFrame';
import CardMeta from '@modules/app/components/CardMeta';
import DataTable from '@modules/app/components/DataTable';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import StatusPill from '@modules/app/components/StatusPill';
import type {RegistrationRequest} from '@/types/firestore';

interface RequestsPanelProps {
    isPhone: boolean;
    requests: readonly RegistrationRequest[];
    planRequests: readonly Customer[];
    onApprove: (request: RegistrationRequest) => void;
    onDecline: (request: RegistrationRequest) => void;
    onAction: AskForAction;
}

function Section({title, children}: {title: string; children: ReactNode}) {
    return (
        <Box component='section'>
            <Typography component='h2' sx={{fontSize: '1rem', fontWeight: 700, mb: 1.25}}>{title}</Typography>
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

function ChosenPlans({isPhone, planRequests, onAction}: Pick<RequestsPanelProps, 'isPhone' | 'planRequests' | 'onAction'>) {
    const {palette} = useTheme();
    const planPill = ({organization: {requestedPlan}}: Customer) => requestedPlan
        && <StatusPill label={getPlan(requestedPlan).name} color={palette.beige.main} Icon={WorkspacePremiumOutlined} />;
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
                getRowKey={({organization}) => organization.id}
                getRowColor={() => palette.beige.main}
                columns={[
                    {label: 'Organization', render: ({organization}) => organization.name},
                    {label: 'Plan', render: planPill},
                    {label: 'Price', from: 'md', render: ({organization: {requestedPlan}}) => requestedPlan && formatPlanPrice(requestedPlan)},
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
                <CardFrame key={customer.organization.id} accentColor={palette.beige.main}>
                    <Stack direction='row' spacing={1} sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                        <CardTitle>{customer.organization.name}</CardTitle>
                        {planPill(customer)}
                    </Stack>
                    <Stack spacing={0.75}>
                        <CardMeta Icon={HourglassBottomRounded}>{customer.accessLabel}</CardMeta>
                        <CardMeta Icon={ScheduleRounded}>{formatSent(customer.organization.planRequestedAt)}</CardMeta>
                    </Stack>
                    {answer(customer)}
                </CardFrame>
            ))}
        </Stack>
    );
}

/** Everything that waits for an answer from the admin of TableTune. */
function RequestsPanel({isPhone, requests, planRequests, onApprove, onDecline, onAction}: RequestsPanelProps) {
    if (requests.length + planRequests.length === 0) {
        return (
            <Box sx={{py: 8}}>
                <EmptyListMessage
                    icon={<InboxOutlined sx={{fontSize: 48, color: 'textMuted'}} />}
                    title='No open requests'
                    description='New organizations and chosen plans appear here.'
                />
            </Box>
        );
    }

    return (
        <Stack spacing={3.5}>
            {requests.length > 0 && (
                <Section title='New organizations'>
                    <NewOrganizations isPhone={isPhone} requests={requests} onApprove={onApprove} onDecline={onDecline} />
                </Section>
            )}
            {planRequests.length > 0 && (
                <Section title='Chosen plans'>
                    <ChosenPlans isPhone={isPhone} planRequests={planRequests} onAction={onAction} />
                </Section>
            )}
        </Stack>
    );
}

export default RequestsPanel;
