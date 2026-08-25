import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {Provider} from 'react-redux';

import {useNavigate} from 'react-router-dom';
import {ThemeProvider} from '@utils/mui';

import type {VenuesOnboardingProps} from '@modules/venues/types';
import VenuesOnboarding from '@modules/venues/components/VenuesOnboarding';
import {completeStep, setCompletedSteps} from '@redux/venue/VenueSlice';
import {store} from '@redux/store';

vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNavigate: vi.fn(),
}));

const mockNavigate = vi.fn();
const mockOnViewVenue = vi.fn();
const mockOnViewFloor = vi.fn();
const mockOnGoToVenues = vi.fn();

function renderComponent(props: Partial<VenuesOnboardingProps> = {}) {
    const defaultProps: VenuesOnboardingProps = {
        onCreateClick: vi.fn(),
        onViewVenue: mockOnViewVenue,
        onViewFloor: mockOnViewFloor,
        onGoToVenues: mockOnGoToVenues,
        ...props,
    };

    return render(
        <Provider store={store}>
            <ThemeProvider>
                <VenuesOnboarding {...defaultProps} />
            </ThemeProvider>
        </Provider>
    );
}

// Scope queries to a single step card: the title's nearest Box is the content
// wrapper; its parent is the card root rendered by VenuesOnboardingStep.
function getStepCardByTitle(title: string): HTMLElement {
    const card = screen.getByText(title).closest('.MuiBox-root')?.parentElement as HTMLElement;

    expect(card).not.toBeNull();

    return card;
}

describe('VenuesOnboarding', () => {
    beforeEach(() => {
        // Reset venue state between tests
        store.dispatch(setCompletedSteps([]));

        // Reset router mock between tests
        vi.mocked(useNavigate).mockClear();
        vi.mocked(useNavigate).mockReturnValue(mockNavigate);
        mockNavigate.mockClear();
        mockOnViewVenue.mockClear();
        mockOnViewFloor.mockClear();
        mockOnGoToVenues.mockClear();
    });

    // ── Header content ──

    test('renders celebration badge text', () => {
        renderComponent();

        expect(screen.getByText("🎉 Let's get your venue ready!")).toBeInTheDocument();
    });

    test('heading contains TableTune! span', () => {
        renderComponent();

        const heading = screen.getByRole('heading', {level: 1});
        const tableTuneSpan = heading.querySelector('span');

        expect(tableTuneSpan).not.toBeNull();
        expect(tableTuneSpan).toHaveTextContent('TableTune!');
    });

    test('subtitle shows reservation copy when no steps completed', () => {
        renderComponent();

        expect(screen.getByText('Complete steps to start managing reservations')).toBeInTheDocument();
    });

    test('subtitle switches to Great start copy after first step completes', () => {
        store.dispatch(completeStep(1));

        renderComponent();

        expect(screen.getByText('Great start! Keep going to finish setting up your venue.')).toBeInTheDocument();
    });

    // ── Progress indicators ──

    test('pill shows 0 of 4 steps completed initially', () => {
        renderComponent();

        expect(screen.getByText('0 of 4 steps completed')).toBeInTheDocument();
    });

    test('progressbar exposes ARIA values matching completed count for each state', () => {
        const states: number[][] = [[], [1, 2], [1, 2, 3, 4]];

        for (const completedSteps of states) {
            store.dispatch(setCompletedSteps(completedSteps));

            const {unmount} = renderComponent();

            const progressBar = screen.getByRole('progressbar');
            expect(progressBar).toBeInTheDocument();
            expect(progressBar).toHaveAttribute('aria-valuemin', '0');
            expect(progressBar).toHaveAttribute('aria-valuemax', '4');
            expect(progressBar).toHaveAttribute('aria-valuenow', String(completedSteps.length));

            unmount();
        }
    });

    test('does not render MuiLinearProgress', () => {
        const {container} = renderComponent();

        expect(container.querySelector('[class*="MuiLinearProgress"]')).toBeNull();
    });

    // ── Step cards ──

    test('renders all four step titles', () => {
        renderComponent();

        expect(screen.getByText('Create your first Venue')).toBeInTheDocument();
        expect(screen.getByText('Design your floor layout')).toBeInTheDocument();
        expect(screen.getByText('Add your team members')).toBeInTheDocument();
        expect(screen.getByText('Schedule your first event')).toBeInTheDocument();
    });

    test('shows one Start step button firing onCreateClick and three locked steps initially', () => {
        const onCreateClick = vi.fn();

        renderComponent({onCreateClick});

        const startButtons = screen.getAllByRole('button', {name: /^Start step$/i});
        expect(startButtons).toHaveLength(1);

        fireEvent.click(startButtons[0]);

        expect(onCreateClick).toHaveBeenCalledTimes(1);
        expect(screen.getAllByTestId('LockIcon')).toHaveLength(3);
    });

    test('after completing step 1 shows Done state and Start step firing onStepClick with 2', () => {
        const onStepClick = vi.fn();

        store.dispatch(setCompletedSteps([1]));

        renderComponent({onStepClick});

        expect(screen.getAllByTestId('CheckCircleIcon').length).toBeGreaterThanOrEqual(1);

        const startButtons = screen.getAllByRole('button', {name: /^Start step$/i});
        expect(startButtons).toHaveLength(1);

        fireEvent.click(startButtons[0]);

        expect(onStepClick).toHaveBeenCalledWith(2);
        expect(screen.getByText('1 of 4 steps completed')).toBeInTheDocument();
    });

    test('completed step-1 card shows View Venue firing onViewVenue exactly once', () => {
        store.dispatch(setCompletedSteps([1]));

        renderComponent();

        const stepOneCard = getStepCardByTitle('Create your first Venue');
        const viewVenueButton = within(stepOneCard).getByRole('button', {name: /^View Venue$/i});

        fireEvent.click(viewVenueButton);

        expect(mockOnViewVenue).toHaveBeenCalledTimes(1);
    });

    test('completed step-3 card shows a non-clickable Completed button', () => {
        store.dispatch(setCompletedSteps([3]));

        renderComponent();

        const stepThreeCard = getStepCardByTitle('Add your team members');
        const completedButton = within(stepThreeCard).getByRole('button', {name: /^Completed$/i});

        expect(completedButton).toBeDisabled();

        // No handler is wired — firing a click must be a complete no-op
        expect(() => fireEvent.click(completedButton)).not.toThrow();
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockOnViewVenue).not.toHaveBeenCalled();
        expect(mockOnViewFloor).not.toHaveBeenCalled();

        // Green pill carries the CheckCircle start-icon
        expect(completedButton.querySelector('svg')).not.toBeNull();
    });

    test('after setting completed step 2 shows Done chip and Start step firing onCreateClick once', () => {
        const onCreateClick = vi.fn();

        store.dispatch(setCompletedSteps([2]));

        renderComponent({onCreateClick});

        expect(screen.getByText('Done')).toBeInTheDocument();

        const startButtons = screen.getAllByRole('button', {name: /^Start step$/i});
        expect(startButtons).toHaveLength(1);

        fireEvent.click(startButtons[0]);

        expect(onCreateClick).toHaveBeenCalledTimes(1);
    });

    test('with three steps done renders three Done chips and card four group fires both handlers once each', () => {
        const onStepClick = vi.fn();
        const onSkipStep = vi.fn();

        store.dispatch(setCompletedSteps([1, 2, 3]));

        renderComponent({onStepClick, onSkipStep});

        expect(screen.getAllByText('Done')).toHaveLength(3);

        // Card 4 is ACTIVE and renders a two-button group
        const stepFourCard = getStepCardByTitle('Schedule your first event');
        const startButton = within(stepFourCard).getByRole('button', {name: /^Start step$/i});
        const skipButton = within(stepFourCard).getByRole('button', {name: /^Skip for now$/i});

        // Completed cards expose PER-STEP actions: card 1 → View Venue, card 2 → View Floor,
        // card 3 → non-clickable Completed pill
        const stepThreeCard = getStepCardByTitle('Add your team members');
        expect(within(stepThreeCard).getByRole('button', {name: /^Completed$/i})).toBeDisabled();

        const viewVenueButtons = screen.getAllByRole('button', {name: /^View Venue$/i});
        expect(viewVenueButtons).toHaveLength(1);

        const viewFloorButtons = screen.getAllByRole('button', {name: /^View Floor$/i});
        expect(viewFloorButtons).toHaveLength(1);

        fireEvent.click(viewVenueButtons[0]);
        fireEvent.click(viewFloorButtons[0]);

        expect(mockOnViewVenue).toHaveBeenCalledTimes(1);
        expect(mockOnViewFloor).toHaveBeenCalledTimes(1);

        // 'Start step' starts the event step — it must NOT skip
        fireEvent.click(startButton);

        expect(onStepClick).toHaveBeenCalledTimes(1);
        expect(onStepClick).toHaveBeenCalledWith(4);
        expect(onSkipStep).not.toHaveBeenCalled();

        // 'Skip for now' fires the skip flow separately
        fireEvent.click(skipButton);

        expect(onSkipStep).toHaveBeenCalledTimes(1);
        expect(onSkipStep).toHaveBeenCalledWith(4);
    });

    // Regression net: completing only the last step must still surface the first-step CTA
    // while the skipped-ahead card shows its Done state (steps are order-independent).
    test('with completedSteps=[4] shows step-4 Done chip, one Start step firing onCreateClick and progress 1 of 4', () => {
        const onCreateClick = vi.fn();
        const onSkipStep = vi.fn();

        store.dispatch(setCompletedSteps([4]));

        renderComponent({onCreateClick, onSkipStep});

        expect(screen.getByText('1 of 4 steps completed')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');

        const startButtons = screen.getAllByRole('button', {name: /^Start step$/i});
        expect(startButtons).toHaveLength(1);

        fireEvent.click(startButtons[0]);

        expect(onCreateClick).toHaveBeenCalledTimes(1);

        // Completed cards show actions PER-STEP — no View Venue / View Floor anywhere.
        // Card 4's completed footer keeps its Completed pill PLUS a quiet Skip exit hatch.
        expect(screen.queryByRole('button', {name: /^View Venue$/i})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^View Floor$/i})).not.toBeInTheDocument();

        // Scope the Done chip to the step-4 card root (title's nearest Box is the content
        // wrapper; its parent is the card root rendered by VenuesOnboardingStep).
        const stepFourCard = getStepCardByTitle('Schedule your first event');
        expect(within(stepFourCard).getByText('Done')).toBeInTheDocument();

        // Completed card 4 keeps a working Skip hatch beside its disabled pill
        expect(within(stepFourCard).getByRole('button', {name: /^Completed$/i})).toBeDisabled();

        fireEvent.click(within(stepFourCard).getByRole('button', {name: /^Skip for now$/i}));

        expect(onSkipStep).toHaveBeenCalledTimes(1);
        expect(onSkipStep).toHaveBeenCalledWith(4);
    });

    test('with completedSteps=[1,3] shows two Done chips and Start step firing onStepClick with 2', () => {
        const onStepClick = vi.fn();

        store.dispatch(setCompletedSteps([1, 3]));

        renderComponent({onStepClick});

        expect(screen.getAllByText('Done')).toHaveLength(2);
        expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');

        // Completed cards expose PER-STEP actions: card 1 → View Venue only;
        // card 3 renders the non-clickable Completed pill
        expect(screen.getAllByRole('button', {name: /^View Venue$/i})).toHaveLength(1);

        const stepThreeCard = getStepCardByTitle('Add your team members');
        expect(within(stepThreeCard).getByRole('button', {name: /^Completed$/i})).toBeDisabled();

        expect(screen.queryByRole('button', {name: /^View Floor$/i})).not.toBeInTheDocument();

        const startButtons = screen.getAllByRole('button', {name: /^Start step$/i});
        expect(startButtons).toHaveLength(1);

        fireEvent.click(startButtons[0]);

        expect(onStepClick).toHaveBeenCalledTimes(1);
        expect(onStepClick).toHaveBeenCalledWith(2);
    });

    test('with completedSteps=[1,2] Start step fires onStepClick with 3 exactly once', () => {
        const onStepClick = vi.fn();

        store.dispatch(setCompletedSteps([1, 2]));

        renderComponent({onStepClick});

        const startButtons = screen.getAllByRole('button', {name: /^Start step$/i});
        expect(startButtons).toHaveLength(1);

        fireEvent.click(startButtons[0]);

        expect(onStepClick).toHaveBeenCalledTimes(1);
        expect(onStepClick).toHaveBeenCalledWith(3);
    });

    // ── Card body activation ──

    // Regression net: card body is a full-height content wrapper, so real mouse clicks land on
    // descendants — body clicks must activate the active step exactly once (Issue 1).
    test('activates active step when its card body descendant (title) is clicked', () => {
        const onCreateClick = vi.fn();

        renderComponent({onCreateClick});

        fireEvent.click(screen.getByText('Create your first Venue'));

        expect(onCreateClick).toHaveBeenCalledTimes(1);
    });

    // Regression net: step 4 body click must START the step (same handler as its visible
    // "Start step" button) instead of being a dead zone or a hidden skip (Issue 2).
    test('step 4 card body click triggers onStepClick with 4 while its Skip for now button fires onSkipStep with 4', () => {
        const onStepClick = vi.fn();
        const onSkipStep = vi.fn();

        store.dispatch(setCompletedSteps([1, 2, 3]));

        renderComponent({onStepClick, onSkipStep});

        const stepFourCard = getStepCardByTitle('Schedule your first event');

        // Body activation (title descendant) = START — never skip
        fireEvent.click(within(stepFourCard).getByText('Schedule your first event'));

        expect(onStepClick).toHaveBeenCalledTimes(1);
        expect(onStepClick).toHaveBeenCalledWith(4);
        expect(onSkipStep).not.toHaveBeenCalled();

        // The Skip BUTTON separately fires the skip flow
        fireEvent.click(within(stepFourCard).getByRole('button', {name: /^Skip for now$/i}));

        expect(onSkipStep).toHaveBeenCalledTimes(1);
        expect(onSkipStep).toHaveBeenCalledWith(4);
        expect(onStepClick).toHaveBeenCalledTimes(1);
    });

    test('active card 4 renders Start step with gradient background beside Skip for now', () => {
        store.dispatch(setCompletedSteps([1, 2, 3]));

        renderComponent({onStepClick: vi.fn(), onSkipStep: vi.fn()});

        const stepFourCard = getStepCardByTitle('Schedule your first event');
        const startButton = within(stepFourCard).getByRole('button', {name: /^Start step$/i});
        const skipButton = within(stepFourCard).getByRole('button', {name: /^Skip for now$/i});

        expect(startButton).toBeInTheDocument();
        expect(skipButton).toBeInTheDocument();

        // Contained CTA carries the theme gradientPrimary background; Skip stays quiet text-style
        expect(startButton.className).toContain('MuiButton-contained');
        expect(skipButton.className).toContain('MuiButton-text');
        expect(getComputedStyle(startButton).backgroundImage).toContain('linear-gradient');
    });

    // ── Action buttons count ──

    test.each([
        {completedSteps: [1], expectedActionButtons: 1},
        {completedSteps: [1, 2, 3], expectedActionButtons: 2},
    ])(
        'renders $expectedActionButtons Start/Skip CTA buttons for the active step when $completedSteps are done',
        ({completedSteps, expectedActionButtons}) => {
            store.dispatch(setCompletedSteps(completedSteps));

            renderComponent();

            // Scoped to Start/Skip labels — completed cards additionally render their per-step
            // actions (View Venue / View Floor / disabled Completed pill). Active card 4 renders
            // a two-button group ('Start step' + 'Skip for now'), earlier actives render one.
            const actionButtons = screen.getAllByRole('button', {name: /^(Start step|Skip for now)$/i});
            expect(actionButtons).toHaveLength(expectedActionButtons);
        }
    );

    // Regression net: fully completed onboarding keeps NO active CTA — completed cards
    // expose their PER-STEP actions (card 1 View Venue, card 2 View Floor, cards 3 AND 4
    // disabled Completed pills) while card bodies stay inert; card 4 additionally keeps its
    // quiet "Skip for now" exit hatch and the venues navigation button stays wired.
    test('with all steps completed clicking any card title fires nothing and each completed action fires its handler once', () => {
        const onCreateClick = vi.fn();
        const onStepClick = vi.fn();
        const onSkipStep = vi.fn();

        store.dispatch(setCompletedSteps([1, 2, 3, 4]));

        renderComponent({onCreateClick, onStepClick, onSkipStep});

        [
            'Create your first Venue',
            'Design your floor layout',
            'Add your team members',
            'Schedule your first event',
        ].forEach((title) => {
            fireEvent.click(screen.getByText(title));
        });

        expect(onCreateClick).not.toHaveBeenCalled();
        expect(onStepClick).not.toHaveBeenCalled();

        expect(screen.queryByRole('button', {name: /^Start step$/i})).not.toBeInTheDocument();

        // Exactly one View Venue (card 1), one View Floor (card 2) and TWO disabled
        // Completed pills (cards 3 and 4) remain, plus card 4's quiet Skip exit hatch
        const viewVenueButtons = screen.getAllByRole('button', {name: /^View Venue$/i});
        expect(viewVenueButtons).toHaveLength(1);

        const viewFloorButtons = screen.getAllByRole('button', {name: /^View Floor$/i});
        expect(viewFloorButtons).toHaveLength(1);

        const completedPills = screen.getAllByRole('button', {name: /^Completed$/i});
        expect(completedPills).toHaveLength(2);
        completedPills.forEach((pill) => expect(pill).toBeDisabled());

        const skipButtons = screen.getAllByRole('button', {name: /^Skip for now$/i});
        expect(skipButtons).toHaveLength(1);

        // Clicking each fires its own behavior — wired actions fire their handlers, the
        // disabled pills stay inert; card bodies stay inert
        fireEvent.click(viewVenueButtons[0]);
        fireEvent.click(viewFloorButtons[0]);
        fireEvent.click(completedPills[0]);

        expect(mockOnViewVenue).toHaveBeenCalledTimes(1);
        expect(mockOnViewFloor).toHaveBeenCalledTimes(1);
        expect(onSkipStep).not.toHaveBeenCalled();

        // Card 4's Skip remains clickable in the all-complete state → skip flow with 4
        fireEvent.click(skipButtons[0]);

        expect(onSkipStep).toHaveBeenCalledTimes(1);
        expect(onSkipStep).toHaveBeenCalledWith(4);

        const venuesButton = screen.getByRole('button', {name: /Go to Venues/i});
        const allButtons = screen.getAllByRole('button');
        const nonCardActionButtons = allButtons.filter(
            (button) => !viewVenueButtons.includes(button) && !viewFloorButtons.includes(button)
        );

        // The Completed pills ARE role=button — counted here alongside Skip + Go to Venues
        expect(allButtons).toHaveLength(6);
        expect(nonCardActionButtons).toEqual([...completedPills, skipButtons[0], venuesButton]);
    });

    // Back-compat: onViewVenue is optional — without it completed cards render no View Venue
    test('without onViewVenue prop completed cards render no View Venue button', () => {
        store.dispatch(setCompletedSteps([1]));

        renderComponent({onViewVenue: undefined});

        expect(screen.queryByRole('button', {name: /^View Venue$/i})).not.toBeInTheDocument();
    });

    // Back-compat mirror: onViewFloor is optional — without it completed cards render no View Floor
    test('without onViewFloor prop completed cards render no View Floor button', () => {
        store.dispatch(setCompletedSteps([1, 2]));

        renderComponent({onViewFloor: undefined});

        expect(screen.queryByRole('button', {name: /^View Floor$/i})).not.toBeInTheDocument();
    });

    // Completed card actions are PER-STEP — the step-2 card exposes View Floor wired to onViewFloor
    test('completed step-2 card shows View Floor firing onViewFloor exactly once', () => {
        store.dispatch(setCompletedSteps([1, 2]));

        renderComponent();

        const stepTwoCard = getStepCardByTitle('Design your floor layout');
        const viewFloorButton = within(stepTwoCard).getByRole('button', {name: /^View Floor$/i});

        fireEvent.click(viewFloorButton);

        expect(mockOnViewFloor).toHaveBeenCalledTimes(1);
    });

    // ── Helper lines ──

    test('helper line hidden at zero steps, shown mid-progress, replaced by all-set copy at four steps', () => {
        const {queryByText: queryAtZero, unmount: unmountZero} = renderComponent();
        expect(queryAtZero(/Continue with the remaining steps/)).not.toBeInTheDocument();
        unmountZero();

        store.dispatch(setCompletedSteps([1]));

        const {getByText: getAtMid, unmount: unmountMid} = renderComponent();
        expect(getAtMid('Continue with the remaining steps to unlock full venue management.')).toBeInTheDocument();
        unmountMid();

        store.dispatch(setCompletedSteps([1, 2, 3, 4]));

        renderComponent();
        expect(screen.getByText('All set! Your venue is ready to go.')).toBeInTheDocument();
    });

    // ── Tips and navigation ──

    test('renders both tip texts and navigates to venues from enabled Go to Venues button', () => {
        // First two steps must be done for the CTA to be enabled and clickable
        store.dispatch(setCompletedSteps([1, 2]));

        renderComponent();

        expect(
            screen.getByText('Tip: Complete first two steps to unlock your Dashboard.')
        ).toBeInTheDocument();
        expect(
            screen.getByText('You can always complete the remaining steps later - your progress is automatically saved.')
        ).toBeInTheDocument();

        const venuesButton = screen.getByRole('button', {name: /Go to Venues/i});

        expect(venuesButton).toBeEnabled();

        fireEvent.click(venuesButton);

        // Force-completion fires before navigation (guard admits the user)
        expect(mockOnGoToVenues).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/venues');
    });

    // Disable gate: without step 1 the tip panel CTA is disabled and inert
    test('Go to Venues is disabled by default when no steps are completed', () => {
        renderComponent();

        const venuesButton = screen.getByRole('button', {name: /Go to Venues/i});

        expect(venuesButton).toBeDisabled();

        fireEvent.click(venuesButton);

        // Disabled CTA must not force-complete steps or navigate
        expect(mockOnGoToVenues).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('Go to Venues is enabled once the first two steps are completed and navigates exactly once', () => {
        store.dispatch(setCompletedSteps([1, 2]));

        renderComponent();

        const venuesButton = screen.getByRole('button', {name: /Go to Venues/i});

        expect(venuesButton).toBeEnabled();

        fireEvent.click(venuesButton);

        // Force-completion callback fires BEFORE the navigation so the /venues
        // guard sees all steps done on arrival
        expect(mockOnGoToVenues).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/venues');
    });

    // Pins includes(1) && includes(2) semantics: CTA stays locked while either of
    // the first two steps is incomplete, even if later steps are done
    test('Go to Venues stays disabled while either of the first two steps is incomplete', () => {
        store.dispatch(setCompletedSteps([2, 3]));

        renderComponent();

        const venuesButton = screen.getByRole('button', {name: /Go to Venues/i});

        expect(venuesButton).toBeDisabled();

        fireEvent.click(venuesButton);

        // Disabled CTA must not force-complete steps or navigate
        expect(mockOnGoToVenues).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    // Step 2 missing → still locked even though step 1 is done
    test('Go to Venues stays disabled when only step 1 of the first two is completed', () => {
        store.dispatch(setCompletedSteps([1]));

        renderComponent();

        const venuesButton = screen.getByRole('button', {name: /Go to Venues/i});

        expect(venuesButton).toBeDisabled();

        fireEvent.click(venuesButton);

        // Disabled CTA must not force-complete steps or navigate
        expect(mockOnGoToVenues).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    // ── Atmosphere layer ──

    test('renders decorative atmosphere wrapper hidden from accessibility tree', () => {
        const {container} = renderComponent();

        expect(container.querySelector('[aria-hidden="true"]')).toBeTruthy();
    });
});
