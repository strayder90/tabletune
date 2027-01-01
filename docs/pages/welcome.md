# Welcome

The public, lazy-loaded `/welcome` page helps new customers and staff install Table Tune before signing in. It reads no Firestore data and stays outside the authorization guard.

The wizard introduces the app, offers device-specific installation help, then explains how to open the installed app and sign in. Every step has a support email link. The first two steps can be skipped to the login page at `/`. Back buttons preserve the current browser session.

The welcome route uses its own centered card with three progress segments and actions at the bottom.
The iPhone instructions illustrate Safari's toolbar with Share highlighted and use three numbered instruction cards.
Android and computer guidance includes an app preview, while the ready screen highlights the real Table Tune icon in a Home Screen illustration.
The page automatically selects the relevant guidance without a device selector. It uses the shared theme and button styles.

iPhone and iPad visitors see Safari Share and Add to Home Screen instructions. Android and desktop browsers can use their saved installation prompt. A dismissed or failed prompt leaves the visitor on the installation screen with browser-menu guidance. Browsers without installation support can use the normal login page.

Embedded-browser detection is a best-effort user-agent hint. Gmail, Outlook, Facebook, Instagram and Android WebView visitors get external-browser guidance and a copy-link control. The ordinary steps remain available because detection is incomplete.

The app captures `beforeinstallprompt` at startup so the lazy page can use an earlier event. Each browser event is used once. Installed standalone sessions redirect to `/`. The PWA manifest explicitly uses `start_url: '/'` and `short_name: 'Table Tune'`, so installation from the welcome page opens the login route.

Component tests cover device-specific steps, prompt acceptance, dismissal and failure, early and late prompt events, back navigation and installed-app redirects. Playwright covers the public flow at 320, 390 and 1280 pixels. Real operating-system installation is a manual check because the emulator build disables the service worker.
