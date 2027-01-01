import {useMemo, useState} from 'react';
import {Box, Stack, Typography, useTheme} from '@mui/material';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import BlockRounded from '@mui/icons-material/BlockRounded';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import HourglassBottomRounded from '@mui/icons-material/HourglassBottomRounded';
import MailOutlined from '@mui/icons-material/MailOutlined';
import MarkEmailReadOutlined from '@mui/icons-material/MarkEmailReadOutlined';
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';

import CustomerMenu from '@modules/administration/components/CustomerMenu';
import FilterCard from '@modules/administration/components/FilterCard';
import PaymentStatusLine from '@modules/administration/components/PaymentStatusLine';
import {useAccessColors} from '@modules/administration/hooks/useAccessColors';
import type {AskForAction, Customer} from '@modules/administration/types';
import {ACCESS_LABELS, filterCustomers, getWelcomeStatus, toCustomers} from '@modules/administration/utils/customers';
import AppBanner from '@modules/app/components/AppBanner';
import CardFrame from '@modules/app/components/CardFrame';
import CardMeta from '@modules/app/components/CardMeta';
import DataTable from '@modules/app/components/DataTable';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import ListPagination from '@modules/app/components/ListPagination';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import SearchInput from '@modules/app/components/SearchInput';
import StatusPill from '@modules/app/components/StatusPill';
import {useCustomerAccounts, useOwners} from '@/hooks/administration.hooks';
import type {OrganizationAccess} from '@/utils/organizationAccess';

const ACCESS_CARDS = [
    {access: 'trial', label: 'Free trial', description: 'Trying the app', icon: HourglassBottomRounded},
    {access: 'active', label: 'Active', description: 'With a plan', icon: CheckCircleOutlined},
    {access: 'ended', label: 'Ended', description: 'Trial is over', icon: BlockRounded},
    {access: 'paused', label: 'Paused', description: 'Turned off by you', icon: PauseCircleOutlined},
] as const;

const PAGE_SIZE = 10;

interface CustomersPanelProps {
    isPhone: boolean;
    /** Without their owners and payments: this list loads those of the customers it shows. */
    customers: readonly Customer[];
    onOpen: (customer: Customer) => void;
    onAction: AskForAction;
}

/** Whether the welcome message went out. `subject` names it where no column does. */
function WelcomePill({customer, subject}: {customer: Customer; subject?: string}) {
    const {palette} = useTheme();
    const status = getWelcomeStatus(customer);

    if (!status) return null;
    const isSent = status === 'sent';

    return (
        <StatusPill
            label={[subject, isSent ? 'Sent' : 'Pending'].filter(Boolean).join(' ')}
            color={isSent ? palette.success.main : palette.warning.main}
            Icon={isSent ? MarkEmailReadOutlined : MailOutlined}
        />
    );
}

function CustomerCard({customer, onOpen, onAction}: {customer: Customer} & Pick<CustomersPanelProps, 'onOpen' | 'onAction'>) {
    const {organization, ownerName, access, accessLabel, planLabel} = customer;
    const color = useAccessColors()[access];

    return (
        <CardFrame accentColor={color} onClick={() => onOpen(customer)}>
            <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
                <Typography noWrap sx={{fontWeight: 700, fontSize: '1.1rem', flex: 1}}>{organization.name}</Typography>
                <StatusPill label={ACCESS_LABELS[access]} color={color} />
                <CustomerMenu customer={customer} onAction={onAction} />
            </Stack>
            <Stack spacing={0.75}>
                <CardMeta Icon={PersonOutlined}>{ownerName}</CardMeta>
                <CardMeta Icon={HourglassBottomRounded}>{accessLabel}</CardMeta>
                {(organization.requestedPlan ?? organization.plan) && <CardMeta Icon={WorkspacePremiumOutlined}>{planLabel}</CardMeta>}
                <PaymentStatusLine customer={customer} />
                {getWelcomeStatus(customer) && <Box><WelcomePill customer={customer} subject='Welcome email' /></Box>}
            </Stack>
        </CardFrame>
    );
}

/** All organizations, and how long each of them can use the app. */
function CustomersPanel({isPhone, customers, onOpen, onAction}: CustomersPanelProps) {
    const colors = useAccessColors();
    const [search, setSearch] = useState('');
    const [access, setAccess] = useState<OrganizationAccess | null>(null);
    const [page, setPage] = useState(1);
    const isSearching = Boolean(search.trim());
    const {data: owners, isError: ownersFailed} = useOwners(isSearching);
    const searched = useMemo(
        () => isSearching && owners ? toCustomers(customers.map(({organization}) => organization), owners, []) : customers, [isSearching, owners, customers]
    );
    const found = filterCustomers(searched, search, access);
    const shownPage = Math.min(page, Math.max(1, Math.ceil(found.length / PAGE_SIZE)));
    const shownOrganizations = found.slice((shownPage - 1) * PAGE_SIZE, shownPage * PAGE_SIZE).map(({organization}) => organization);
    const {paymentsFailed, ...accounts} = useCustomerAccounts(shownOrganizations);
    const shown = toCustomers(shownOrganizations, accounts.owners, accounts.payments);

    return (
        <Stack spacing={2}>
            <Box sx={{display: 'grid', gridTemplateColumns: {xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))'}, gap: 1.5}}>
                {ACCESS_CARDS.map(({access: value, ...card}) => (
                    <FilterCard
                        key={value}
                        {...card}
                        value={customers.filter((customer) => customer.access === value).length}
                        color={colors[value]}
                        selected={access === value}
                        onClick={() => {
                            setAccess(access === value ? null : value);
                            setPage(1);
                        }}
                    />
                ))}
            </Box>
            {paymentsFailed && <AppBanner severity='warning'>The payments could not be loaded, so you can&apos;t see or change them now.</AppBanner>}
            <SearchInput
                fullWidth
                value={search}
                onChange={(value) => {
                    setSearch(value);
                    setPage(1);
                }}
                placeholder='Search for organizations or owners'
            />
            {isSearching && ownersFailed && <AppBanner severity='warning'>The owners could not be loaded, so the search finds organizations only.</AppBanner>}
            {found.length === 0 && isSearching && !owners && !ownersFailed ? <LoadingSpinner inline /> : found.length === 0 ? (
                <Box sx={{py: 6}}>
                    <EmptyListMessage
                        icon={<ApartmentRounded sx={{fontSize: 48, color: 'textMuted'}} />}
                        title={customers.length === 0 ? 'No customers yet' : 'No customers found'}
                        description={customers.length === 0 ? 'An organization appears here after you approve its request.' : 'Try another search or status.'}
                    />
                </Box>
            ) : isPhone ? (
                <Stack spacing={1.5}>
                    {shown.map((customer) => <CustomerCard key={customer.organization.id} customer={customer} onOpen={onOpen} onAction={onAction} />)}
                </Stack>
            ) : (
                <DataTable
                    rows={shown}
                    getRowKey={({organization}) => organization.id}
                    onRowClick={onOpen}
                    getRowColor={(customer) => colors[customer.access]}
                    columns={[
                        {label: 'Organization', render: ({organization}) => organization.name},
                        {label: 'Owner', Icon: PersonOutlined, render: ({ownerName}) => ownerName},
                        {label: 'Status', render: (customer) => <StatusPill label={ACCESS_LABELS[customer.access]} color={colors[customer.access]} />},
                        {label: 'Access', render: ({accessLabel}) => accessLabel},
                        {label: 'Welcome email', render: (customer) => getWelcomeStatus(customer) && <WelcomePill customer={customer} />},
                        {label: 'Plan', Icon: WorkspacePremiumOutlined, from: 'md', render: ({organization, planLabel}) =>
                            (organization.requestedPlan ?? organization.plan) && planLabel},
                        {label: 'Payment', from: 'md', render: (customer) => customer.paymentStatus && <PaymentStatusLine stacked customer={customer} />},
                        {label: 'Actions', render: (customer) => <CustomerMenu customer={customer} onAction={onAction} />},
                    ]}
                />
            )}
            <ListPagination
                total={found.length}
                noun='customer'
                paging={{page: shownPage, pageSize: PAGE_SIZE, label: 'Pages of customers', onChange: setPage}}
            />
        </Stack>
    );
}

export default CustomersPanel;
