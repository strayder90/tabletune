import '@testing-library/jest-dom';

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
