# Add a Firebase Service

## 1. Create Service File

```ts
// modules/<feature>/services/<name>Service.ts
import {collection, getDocs} from 'firebase/firestore';
import type {FirestoreError} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import type {AppType} from '@redux/types';

export class ServiceError extends Error {
    public readonly code: string;
    constructor(code: string, message: string) {
        super(message);
        this.name = 'ServiceError';
        this.code = code;
    }
}

export async function fetchItems(): Promise<AppType[]> {
    try {
        const snapshot = await getDocs(collection(db, 'items'));
        return snapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as AppType));
    } catch (error: unknown) {
        throw mapServiceError(error);
    }
}

function mapServiceError(error: unknown): ServiceError {
    if (typeof error === 'object' && error !== null && 'code' in error) {
        return new ServiceError((error as {code: string}).code, 'Operation failed');
    }
    return new ServiceError('unknown', 'An unexpected error occurred');
}
```

**Place in**: `modules/<feature>/services/`

## 2. Create Thunk (if Redux action needed)

```ts
// @redux/<feature>/<feature>Actions.ts
import {createAsyncThunk} from '@reduxjs/toolkit';
import {fetchItems} from '@modules/<feature>/services/<name>Service';

export const fetchItemsThunk = createAsyncThunk(
    '<feature>/fetchItems',
    async () => {
        return await fetchItems();
    }
);
```

## 3. Add Redux Slice (if new state needed)

- Add slice in `@redux/<feature>/<FeatureName>Slice.ts`.
- Add selectors in `@redux/<feature>/<featureName>Selectors.ts`.
- Wire reducer in `src/redux/rootReducer.ts`.

## Rules

- NEVER import Firebase SDK in components — always go through services.
- Map Firebase types to app types before returning.
- Throw typed errors with human-readable messages.
- Import `auth`/`db` from `@/firebase/firebase`, not from `firebase/` directly.
