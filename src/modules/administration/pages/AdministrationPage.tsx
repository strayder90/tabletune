import {useMemo, useState} from 'react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {Stack, useMediaQuery, useTheme} from '@mui/material';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import MenuOutlined from '@mui/icons-material/MenuOutlined';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';

import AdministrationTopBar from '@modules/administration/components/AdministrationTopBar';
import ApproveRequestDialog from '@modules/administration/components/ApproveRequestDialog';
import CountBadge from '@modules/administration/components/CountBadge';
import CustomerActionDialog from '@modules/administration/components/CustomerActionDialog';
import CustomerDetailsDialog from '@modules/administration/components/CustomerDetailsDialog';
import CustomersPanel from '@modules/administration/components/CustomersPanel';
import OverviewPanel from '@modules/administration/components/OverviewPanel';
import OverviewPeriodSelect from '@modules/administration/components/OverviewPeriodSelect';
import PaymentsReceivedDialog from '@modules/administration/components/PaymentsReceivedDialog';
import PlanRequestDetails from '@modules/administration/components/PlanRequestDetails';
import RequestsPanel from '@modules/administration/components/RequestsPanel';
import WelcomeMessageDialog from '@modules/administration/components/WelcomeMessageDialog';
import WelcomeReminder from '@modules/administration/components/WelcomeReminder';
import SupportPanel from '@modules/administration/components/SupportPanel';
import type {ApproveRequestFormValues} from '@modules/administration/forms/approveRequestSchema';
import {useAdministrationOverview} from '@modules/administration/hooks/useAdministrationOverview';
import type {AdministrationTab, AskForAction, Customer, CustomerAction, WelcomeRecipient} from '@modules/administration/types';
import {describeChange} from '@modules/administration/utils/customerActions';
import {getDeletionRequests, getPlanRequests, needsWelcome, toCustomers} from '@modules/administration/utils/customers';
import {getCustomersPath} from '@modules/administration/utils/customerFilters';
import ConfirmDialog from '@modules/app/components/ConfirmDialog';
import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import NoticeSnackbar from '@modules/app/components/NoticeSnackbar';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import PillTabs from '@modules/app/components/PillTabs';
import {useCloseRouteDialog} from '@modules/app/components/RouteHistoryProvider';
import type {Notice} from '@modules/app/types';
import BottomBar from '@modules/dashboard/components/BottomBar';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {
    useApproveRequest,
    useChangeCustomer,
    useCustomerAccounts,
    useDeclineRequest,
    useOrganizations,
    usePendingRequests,
} from '@/hooks/administration.hooks';
import type {CustomerChange} from '@/hooks/administration.hooks';
import {useNewSupportCounts} from '@/hooks/support.hooks';
import {useLastShown} from '@/hooks/useLastShown';
import {useHasOpened} from '@/hooks/useHasOpened';
import type {Payment, RegistrationRequest} from '@/types/firestore';
import {toLoadError, toShownError} from '@utils/errors/appError';

/** Where the admin of TableTune lets organizations in and decides how long they can use the app. */
function AdministrationPage({tab}: {tab: AdministrationTab}) {
    const navigate = useNavigate();
    const {requestId, customerId, organizationId} = useParams<{requestId: string; customerId: string; organizationId: string}>();
    const theme = useTheme();
    const isPhone = useMediaQuery(theme.breakpoints.down('sm'));
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const adminId = useAppSelector(selectUser)?.uid;
    // The period or the filters of the page stay while a window is open over it.
    const {search: address} = useLocation();
    const closeRouteDialog = useCloseRouteDialog(`/administration/${tab}${address}`);

    const requestsQuery = usePendingRequests();
    const organizationsQuery = useOrganizations();
    const queries = [requestsQuery, organizationsQuery];
    const supportQuery = useNewSupportCounts();
    const {today, period, periodAddress, isShowingPayments, paymentTotals, paymentList, customers, counts, attention, newMessageCount} = useAdministrationOverview(tab, {
        organizations: organizationsQuery.data, requests: requestsQuery.data, support: supportQuery.data,
    });
    const hasShownPayments = useHasOpened(isShowingPayments);

    const approve = useApproveRequest();
    const decline = useDeclineRequest();
    const change = useChangeCustomer();

    const [notice, setNotice] = useState<Notice>();
    const [declining, setDeclining] = useState<RegistrationRequest>();
    const [asked, setAsked] = useState<{customer: Customer; action: CustomerAction; payment?: Payment}>();
    const [actionKey, setActionKey] = useState(0);
    const [welcome, setWelcome] = useState<WelcomeRecipient>();
    // Until the next reload. Whoever is approved after that still gets a reminder of their own.
    const [closedReminders, setClosedReminders] = useState<readonly string[]>([]);

    const requests = useMemo(
        () => (requestsQuery.data ?? []).toSorted((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '')), [requestsQuery.data]
    );
    const takenSlugs = useMemo(() => customers.map(({organization}) => organization.slug), [customers]);
    const unwelcomed = useMemo(() => customers.filter(needsWelcome), [customers]);
    const planRequests = getPlanRequests(customers);
    const deletionRequests = getDeletionRequests(customers);
    const openCount = requests.length + planRequests.length + deletionRequests.length;

    const approving = requests.find(({id}) => id === requestId);
    // Only the customer in the open window needs an owner and payments here. The list loads its own.
    const openId = customerId ?? organizationId ?? asked?.customer.organization.id;
    const openOrganizations = useMemo(
        () => customers.map(({organization}) => organization).filter(({id}) => id === openId), [customers, openId]
    );
    const {owners, payments} = useCustomerAccounts(openOrganizations);
    const opened = useMemo(() => toCustomers(openOrganizations, owners, payments, today)[0], [openOrganizations, owners, payments, today]);
    const viewed = customerId ? opened : undefined;
    const viewedPlan = organizationId && opened?.organization.requestedPlan ? opened : undefined;
    // An approved request leaves the list before its email is sent, and a dialog keeps its text while it closes.
    const lastApproving = useLastShown(approving);
    const lastViewed = useLastShown(viewed);
    const lastViewedPlan = useLastShown(viewedPlan);
    const lastDeclining = useLastShown(declining);
    const lastAsked = useLastShown(asked);
    const lastAskedCustomer = useLastShown(asked && (opened ?? asked.customer));

    const handleApprove = (input: ApproveRequestFormValues) => {
        if (!lastApproving || !adminId) return;

        approve.mutate({request: lastApproving, input, adminId}, {
            onSuccess: ({organizationId: newId, emailSent}) => {
                closeRouteDialog();
                setWelcome({
                    organizationId: newId, firstName: lastApproving.firstName, organization: input.organizationName, email: input.ownerEmail, emailSent,
                });
            },
        });
    };

    const handleDecline = () => {
        if (!declining) return;

        decline.mutate(declining.id, {
            onSuccess: () => {
                setDeclining(undefined);
                setNotice({severity: 'success', text: `The request of ${declining.organization} is declined.`});
            },
        });
    };

    const handleChange = (customerChange: CustomerChange) => {
        if (!asked) return;

        change.mutate({organization: asked.customer.organization, change: customerChange}, {
            onSuccess: () => {
                setAsked(undefined);

                // The request is answered, so its address must not open the next one.
                if (organizationId) closeRouteDialog();

                setNotice({severity: 'success', text: describeChange(asked.customer.organization.name, customerChange)});
            },
        });
    };

    const handleAction: AskForAction = (customer, action, payment) => {
        if (action === 'welcome' && customer.owner) {
            setNotice(undefined);
            const {id, name} = customer.organization;
            const {firstName, email} = customer.owner;
            setWelcome({organizationId: id, organization: name, firstName, email});

            return;
        }
        change.reset();
        // What went well before must not stand next to what may go wrong now.
        setNotice(undefined);
        // useLastShown keeps the dialog mounted during exit. Start each new request with a fresh draft.
        setActionKey(key => key + 1);
        setAsked({customer, action, payment});
    };

    const openCustomer = ({organization}: Customer) => navigate(tab === 'overview'
        ? `/administration/overview/customers/${organization.id}/details${address}`
        : `/administration/customers/${organization.id}/details${tab === 'customers' ? address : ''}`);

    const openTab = (value: AdministrationTab) => navigate(`/administration/${value}${value === 'overview' ? periodAddress : ''}`);
    const periodSelect = tab === 'overview' && (
        <OverviewPeriodSelect period={period} onChange={(search) => navigate(`/administration/overview${search}`)} />
    );

    const tabs = [
        {value: 'overview', label: 'Overview', Icon: DashboardOutlined, count: 0},
        {value: 'requests', label: 'Requests', Icon: InboxOutlined, count: openCount},
        {value: 'customers', label: 'Customers', Icon: ApartmentRounded, count: unwelcomed.length},
        {value: 'support', label: 'Support', Icon: SupportAgentOutlined, count: newMessageCount},
    ] as const;

    return (
        <PageShell>
            <PageHeader
                // On a phone the bar below has no words, so the title says which page it is.
                title={isPhone && tab !== 'overview' ? tabs.find(({value}) => value === tab)!.label : 'Administration'}
                // No menu button: the avatar at the top opens the same sidebar.
                top={(
                    <AdministrationTopBar
                        isPhone={isPhone}
                        customers={customers}
                        isLoading={!organizationsQuery.data}
                        attention={attention}
                        isAttentionIncomplete={[...queries, supportQuery].some(({data}) => !data)}
                        onOpenCustomer={openCustomer}
                        onSearchOwners={(search) => navigate(getCustomersPath({}, search))}
                    />
                )}
                action={isPhone && periodSelect}
                tools={(
                    <Stack direction='row' spacing={2} sx={{pb: {xs: 0.5, sm: 1.5}, alignItems: 'center', justifyContent: 'space-between'}}>
                        <PillTabs<AdministrationTab>
                            asStrip
                            label='Overview, requests, customers or support'
                            tabs={tabs.map(({count, ...entry}) => ({...entry, badge: <CountBadge count={count} />}))}
                            value={tab}
                            onChange={openTab}
                        />
                        {!isPhone && periodSelect}
                    </Stack>
                )}
            />
            {tab === 'overview' ? (
                <PageScrollArea withNavReserve={isPhone} containerSx={{pt: 1, pb: 3}}>
                    <OverviewPanel
                        isPhone={isPhone}
                        now={today}
                        period={period}
                        organizations={organizationsQuery}
                        requests={requestsQuery}
                        support={supportQuery}
                        payments={paymentTotals}
                        customers={customers}
                        counts={counts}
                        attention={attention}
                        onNavigate={(path) => navigate(path)}
                        onOpenCustomer={openCustomer}
                        onOpenPayments={() => navigate(`/administration/overview/payments${address}`)}
                    />
                </PageScrollArea>
            ) : queries.some(({data, isError}) => !data && isError) ? (
                <ErrorState
                    error={toLoadError(queries.find(({data, error}) => !data && error)?.error, 'load-administration')}
                    onRetry={() => { for (const {refetch} of queries) void refetch(); }}
                />
            ) : queries.some(({data}) => !data) ? <LoadingSpinner /> : (
                <PageScrollArea withNavReserve={isPhone} containerSx={{pt: 1, pb: 3}}>
                    {tab !== 'support' && (
                        <WelcomeReminder
                            waiting={unwelcomed.filter(({organization}) => !closedReminders.includes(organization.id))}
                            onAction={handleAction}
                            onClose={() => setClosedReminders(unwelcomed.map(({organization}) => organization.id))}
                        />
                    )}
                    {tab === 'requests' ? (
                        <RequestsPanel
                            isPhone={isPhone}
                            requests={requests}
                            planRequests={planRequests}
                            deletionRequests={deletionRequests}
                            onApprove={({id}) => {
                                approve.reset();
                                setNotice(undefined);
                                navigate(`/administration/requests/${id}/approve`);
                            }}
                            onDecline={(request) => {
                                decline.reset();
                                setNotice(undefined);
                                setDeclining(request);
                            }}
                            onOpenPlan={({organization}) => navigate(`/administration/requests/${organization.id}/plan`)}
                            onAction={handleAction}
                        />
                    ) : tab === 'support' ? (
                        <SupportPanel isPhone={isPhone} organizations={organizationsQuery.data ?? []} onNotice={setNotice} />
                    ) : (
                        <CustomersPanel
                            isPhone={isPhone}
                            now={today}
                            customers={customers}
                            paymentTotals={paymentTotals}
                            onOpen={openCustomer}
                            onAction={handleAction}
                        />
                    )}
                </PageScrollArea>
            )}
            <BottomBar<AdministrationTab | 'menu'>
                items={[
                    ...tabs.map(({Icon, ...entry}) => ({...entry, icon: <Icon />})),
                    {value: 'menu', label: 'Menu', icon: <MenuOutlined />},
                ]}
                value={isDrawerOpen ? 'menu' : tab}
                onChange={(value) => {
                    if (value === 'menu') {
                        toggleDrawer();

                        return;
                    }
                    closeDrawer();
                    openTab(value);
                }}
                isMenuOpen={isDrawerOpen}
            />
            <NoticeSnackbar notice={notice} onClose={() => setNotice(undefined)} />
            {welcome && (
                <WelcomeMessageDialog
                    recipient={welcome}
                    onClose={() => setWelcome(undefined)}
                    onSent={() => {
                        setWelcome(undefined);
                        setNotice({severity: 'success', text: `The welcome message to ${welcome.organization} is marked as sent.`});
                    }}
                />
            )}
            {lastApproving && (
                <ApproveRequestDialog
                    key={lastApproving.id}
                    open={Boolean(approving) || (Boolean(requestId) && approve.isPending)}
                    request={lastApproving}
                    takenSlugs={takenSlugs}
                    busy={approve.isPending}
                    error={toShownError(approve.error, 'approve-request')}
                    onClose={closeRouteDialog}
                    onApprove={handleApprove}
                />
            )}
            {lastDeclining && (
                <ConfirmDialog
                    open={Boolean(declining)}
                    title={`Decline ${lastDeclining.organization}?`}
                    confirmLabel='Decline'
                    busy={decline.isPending}
                    error={toShownError(decline.error, 'decline-request')}
                    onClose={() => setDeclining(undefined)}
                    onConfirm={handleDecline}
                >
                    {`${lastDeclining.firstName} gets no account and no message. The request leaves this list.`}
                </ConfirmDialog>
            )}
            {hasShownPayments && (
                <PaymentsReceivedDialog
                    open={isShowingPayments}
                    period={period}
                    source={paymentList}
                    customerIds={new Set(customers.map(({organization}) => organization.id))}
                    onClose={closeRouteDialog}
                />
            )}
            {lastViewed && <CustomerDetailsDialog open={Boolean(viewed)} customer={lastViewed} onClose={closeRouteDialog} onAction={handleAction} />}
            {lastViewedPlan && (
                <PlanRequestDetails open={Boolean(viewedPlan)} customer={lastViewedPlan} onClose={closeRouteDialog} onAction={handleAction} />
            )}
            {lastAsked && lastAskedCustomer && (
                <CustomerActionDialog
                    key={actionKey}
                    open={Boolean(asked)}
                    customer={lastAskedCustomer}
                    action={lastAsked.action}
                    payment={lastAsked.payment}
                    busy={change.isPending}
                    error={toShownError(change.error, lastAsked.action === 'delete' ? 'delete-customer' : 'change-customer')}
                    onClose={() => setAsked(undefined)}
                    onConfirm={handleChange}
                />
            )}
        </PageShell>
    );
}

export default AdministrationPage;
