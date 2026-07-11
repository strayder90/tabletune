import '@testing-library/jest-dom';

// Suppress jsdom "Selector matches unknown element" warnings for Konva custom
// elements (group, layer, stage, shape) rendered by react-konva mocks in tests
// eslint-disable-next-line no-console
const originalWarn = console.warn;
// eslint-disable-next-line no-console
console.warn = (...args: unknown[]) => {
    const msg = typeof args[0] === 'string' ? args[0] : '';

    if (msg.startsWith('Selector matches unknown element')) return;
    // eslint-disable-next-line no-console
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
