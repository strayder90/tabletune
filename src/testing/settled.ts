import {act} from '@testing-library/react';

/**
 * Waits for what a component still does by itself after the last step. React Hook Form, for instance, checks a form and only then
 * reports whether it can be saved. A test that ends before that leaves React updating a page that nobody looks at any more.
 */
export const settled = () => act(async () => {});
