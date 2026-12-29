import {connectFirestoreEmulator, getFirestore} from 'firebase/firestore';

import {app, auth} from './authClient';
import {createFirestoreEmulatorHost, useFirebaseEmulators} from './emulator-config';

const db = getFirestore(app);

if (useFirebaseEmulators) connectFirestoreEmulator(db, createFirestoreEmulatorHost(), 8080);

export {app, auth, db};
