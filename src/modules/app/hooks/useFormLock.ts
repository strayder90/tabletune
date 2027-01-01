import {createContext, useContext} from 'react';

/** True while the last save of a form has an unknown result and would make the same thing twice. */
export const FormLockContext = createContext(false);

export const useFormLock = () => useContext(FormLockContext);
