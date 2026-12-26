import '@testing-library/jest-dom/vitest';
import {configure} from '@testing-library/react';
import {vi} from 'vitest';

// The default second is too short for a dialog to finish closing on a busy CI machine.
configure({asyncUtilTimeout: 5000});

// No unit test may open a real Firebase connection: it reaches for the network and keeps the test run from exiting.
// A test that needs its own double still declares it with vi.mock.
vi.mock('@/firebase/firebase', () => ({app: {}, auth: {currentUser: null}, db: {}}));

// Suppress jsdom "Selector matches unknown element" warnings for Konva custom
// elements (group, layer, stage, shape) rendered by react-konva mocks in tests
// eslint-disable-next-line no-console
const originalWarn = console.warn;
// eslint-disable-next-line no-console
console.warn = (...args: unknown[]) => {
    const msg = typeof args[0] === 'string' ? args[0] : '';

    if (msg.startsWith('Selector matches unknown element')) return;

    originalWarn.call(console, ...args);
};

// Mock matchMedia to simulate a mobile/small viewport (xs breakpoint).
// MUI responsive sx props generate CSS media queries like
//   @media (min-width:0px) { ... }   // xs
//   @media (min-width:900px) { ... } // md
// Only the xs breakpoint (min-width: 0px) fires on mobile, so only
// those rules apply in tests by default. This ensures mobile-first
// responsive content renders visibly.
Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string): MediaQueryList => ({
        matches: query === '(min-width:0px)',
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
    }),
});
