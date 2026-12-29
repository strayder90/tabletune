import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {preloadable} from '@utils/preloadable';

/** Apart from its page, because somebody who is signed in passes that page without ever needing the form. */
export const LoginForm = preloadable(() => import('@modules/authorization/components/LoginForm'), <LoadingSpinner inline />);
