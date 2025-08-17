import {initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import type {FirebaseApp} from 'firebase/app';
import type {Auth} from 'firebase/auth';

import {firebaseConfig} from './config.ts';

const app: FirebaseApp = initializeApp(firebaseConfig);
const auth: Auth = getAuth(app);

export {app, auth};
