import React from 'react';
import {render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';
import PageHeader from '@modules/app/components/PageHeader';

describe('PageHeader', () => {
    test('renders title and helper text', () => {
        render(<PageHeader title='Events' helper='Manage all events and floors.' />);
        expect(screen.getByText('Events')).toBeInTheDocument();
        expect(screen.getByText('Manage all events and floors.')).toBeInTheDocument();
    });

    test('does not render helper when undefined', () => {
        const {container} = render(<PageHeader title='Events' />);
        expect(screen.getByText('Events')).toBeInTheDocument();
        expect(container.querySelectorAll('p')).toHaveLength(0);
    });

    test('renders no helper element when helper is empty string', () => {
        const {container} = render(<PageHeader title='Events' helper='' />);
        expect(container.querySelectorAll('p')).toHaveLength(0);
    });

    test('renders back arrow with default aria-label when onBack is given and fires it on click', () => {
        const onBack = vi.fn();
        render(<PageHeader title='Events' onBack={onBack} />);
        const backButton = screen.getByRole('button', {name: 'Go back'});
        expect(backButton).toBeInTheDocument();
        backButton.click();
        expect(onBack).toHaveBeenCalledTimes(1);
    });

    test('does not render back arrow without onBack', () => {
        render(<PageHeader title='Events' />);
        expect(screen.queryByRole('button', {name: 'Go back'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Open navigation'})).not.toBeInTheDocument();
    });

    test('renders drawer toggle with default aria-label when onToggleDrawer is given and fires it on click', () => {
        const onToggleDrawer = vi.fn();
        render(<PageHeader title='Events' onToggleDrawer={onToggleDrawer} />);
        const burger = screen.getByRole('button', {name: 'Open navigation'});
        expect(burger).toBeInTheDocument();
        burger.click();
        expect(onToggleDrawer).toHaveBeenCalledTimes(1);
    });

    test('hides drawer toggle on xs viewport (style assertion)', () => {
        const {container} = render(<PageHeader title='Events' onToggleDrawer={() => {}} />);
        const burger = screen.getByRole('button', {name: 'Open navigation'});
        expect(burger).toBeInTheDocument();
        // The burger uses display: {xs: 'none', md: 'inline-flex'}. Both
        // responsive declarations must be present in the generated CSS — the
        // xs rule (display:none) hides it on phones, md shows it on desktop.
        const emotionCss = [...container.ownerDocument.querySelectorAll('style[data-emotion]')]
            .map((tag) => tag.textContent ?? '')
            .join('\n');
        expect(emotionCss).toContain('display:none');
        expect(emotionCss).toContain('display:inline-flex');
    });

    test('does not render drawer toggle without onToggleDrawer', () => {
        render(<PageHeader title='Events' />);
        expect(screen.queryByRole('button', {name: 'Open navigation'})).not.toBeInTheDocument();
    });

    test('renders tools after the divider in DOM order', () => {
        const {container} = render(
            <PageHeader
                title='Events'
                helper='helper text'
                tools={<button type='button'>Tool Button</button>}
            />
        );
        const divider = container.querySelector('hr');
        const tool = screen.getByRole('button', {name: 'Tool Button'});
        expect(divider).not.toBeNull();
        expect(
            (divider as HTMLElement).compareDocumentPosition(tool)
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    test('does not render tools container when tools is undefined', () => {
        const {container} = render(<PageHeader title='Events' />);
        expect(container.querySelectorAll('button')).toHaveLength(0);
    });

    test('applies custom aria-labels to back arrow and drawer toggle', () => {
        render(
            <PageHeader
                title='Events'
                onBack={() => {}}
                onToggleDrawer={() => {}}
                backAriaLabel='Custom back'
                drawerAriaLabel='Custom menu'
            />
        );
        expect(screen.getByRole('button', {name: 'Custom back'})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Custom menu'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Go back'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Open navigation'})).not.toBeInTheDocument();
    });
});