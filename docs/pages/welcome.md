# Welcome

The public, lazy-loaded `/welcome` page helps new customers and staff install Table Tune before signing in. It reads no Firestore data and stays outside the authorization guard.

The wizard introduces the app, opens the installation dialog, then explains how to open the installed app and sign in. Visitors can go to login at `/` at any step. Closing the dialog returns to the introduction. Accepting a browser prompt or choosing **I have added it** advances to the ready screen.

Below 600 px the wizard steps and the installation dialog fill the whole screen, with the buttons at the bottom. The dialog does so wherever it opens, above the bottom nav. Larger screens show a centered card. `CurvedBackdrop` fills the wizard page, like [password recovery](AuthorizationPage.md#password-recovery), and the dialog on phones. The cards on larger screens are plain. In the wizard and after password setup the dialog takes the place of the card, and the background behind it is neither dimmed nor blurred.

## Shared installation dialog

The welcome wizard, first-time password setup, Settings and dashboard reminder share one guide. It selects **iPhone & iPad**, **Android** or **Desktop** based on the device. Visitors can switch tabs by tapping or using the arrow keys. Each tab starts with three illustrated instructions followed by a preview of the installed shortcut. The preview does not confirm installation. The sequence repeats every 14 seconds. Previous and Next pause it, Play resumes it, and reduced motion disables autoplay.

The iPhone and iPad tab shows Safari Share, Add to Home Screen and Open as Web App when available. Android shows the Chrome menu. Desktop shows the Chrome or Edge install icon. A saved browser prompt is available only on the matching Android or desktop tab outside embedded browsers. Dismissing it or encountering an error leaves the manual instructions available.

On desktop, the QR code opens `/welcome?install=1` directly in the guide. It carries only the current origin and that fixed path and query, so no password link, account details or other parameters travel with it. Production and staging use separate static images for `tabletuneio.web.app` and `tabletuneio-staging.web.app`. Localhost ports 5173, 5174 and 5180 have preview images that work only on the same computer. Other origins and failed images offer **Copy install link** instead.

Embedded-browser detection is a best-effort user-agent hint. Gmail, Outlook, Facebook, Instagram and Android WebView visitors get external-browser guidance and a copy-link control. The ordinary steps remain available because detection is incomplete.

The app captures `beforeinstallprompt` at startup so the lazy page can use an earlier event. Each browser event is used once. Installed standalone sessions redirect to `/`. The PWA manifest explicitly uses `start_url: '/'` and `short_name: 'Table Tune'`, so installation from the welcome page opens the login route.

## Installation after login

Settings offers **Install TableTune** even after a reminder was dismissed. Opening the guide loads the dialog on demand. On Android the native prompt only opens after the operator chooses Install. Canceling or losing the prompt shows the manual browser instructions. Standalone windows hide installation controls.

An idle mobile dashboard can show a dismissible banner after eight seconds. It never opens a dialog automatically. Activity restarts the delay, and an active event, open dialog, focused field or hidden tab prevents the reminder. The browser records at most three impressions per operator, at least seven days apart, in local storage. Opening the guide or viewing the welcome installation step also suppresses reminders in the current tab via session storage. If storage is unavailable, the reminder stays hidden.

Component tests cover device-specific steps, prompt acceptance, dismissal and failure, early and late prompt events, back navigation and installed-app redirects. Playwright covers the public flow at 320, 390 and 1280 pixels, reduced-motion Safari instructions, simulated Android prompt dismissal, keyboard switching, desktop handoff and QR image failure. Real operating-system installation is a manual check because the emulator build disables the service worker.
