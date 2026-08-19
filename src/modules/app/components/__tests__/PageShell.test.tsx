import React from 'react';
import {render, screen} from '@testing-library/react';
import {describe, expect, test} from 'vitest';
import PageShell from '@modules/app/components/PageShell';

const DEFAULT_GRADIENT = 'radial-gradient(ellipse at 50% 0%, rgba(91, 140, 255, 0.03) 0%, transparent 60%)';

describe('PageShell', () => {
    test('renders children inside the shell', () => {
        render(
            <PageShell>
                <p>hello shell</p>
            </PageShell>
        );
        expect(screen.getByText('hello shell')).toBeInTheDocument();
    });

    test('applies the default gradient background when background is not provided', () => {
        const {container} = render(
            <PageShell>
                <p>content</p>
            </PageShell>
        );
        const shell = container.firstChild as HTMLElement;
        expect(shell).toBeInTheDocument();
        expect(getComputedStyle(shell).backgroundImage).toMatch(/radial-gradient/);
        expect(getComputedStyle(shell).backgroundImage).toContain('rgba(91, 140, 255, 0.03)');
    });

    test('applies a custom background prop', () => {
        const {container} = render(
            <PageShell background='linear-gradient(45deg, red, blue)'>
                <p>content</p>
            </PageShell>
        );
        const shell = container.firstChild as HTMLElement;
        expect(getComputedStyle(shell).backgroundImage).toContain('linear-gradient');
    });

    test('keeps the canonical flex-column full-height layout regardless of background', () => {
        const {container} = render(
            <PageShell>
                <p>content</p>
            </PageShell>
        );
        const shell = container.firstChild as HTMLElement;
        expect(shell).toHaveStyle('display: flex');
        expect(shell).toHaveStyle('flex-direction: column');
        expect(shell).toHaveStyle('overflow: hidden');
    });
});