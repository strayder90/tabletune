import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

const emulator = 'http://127.0.0.1:9099/emulator/v1/projects/demo-tabletune/oobCodes';
const app = 'http://localhost:5174';

class PreviewError extends Error {}

function escapeText(value) {
    return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/** Read the latest local password request. Never send mail, redeem a code or follow an emulator-supplied URL. */
async function prepareEmail(email, flow, request = fetch) {
    if (!email || !['onboarding', 'recovery'].includes(flow)) {
        throw new PreviewError('Usage: node scripts/preview-password-email.mjs owner@example.test onboarding|recovery');
    }

    let codes;
    try {
        const response = await request(emulator, {redirect: 'error', signal: AbortSignal.timeout(5000)});
        if (!response.ok) throw new Error();
        codes = (await response.json()).oobCodes ?? [];
        if (!Array.isArray(codes)) throw new Error();
    } catch (cause) {
        throw new PreviewError('Check the local demo Auth emulator on port 9099 and try again.', {cause});
    }

    const reset = codes.findLast(item => item?.email === email && item.requestType === 'PASSWORD_RESET');
    if (typeof reset?.oobCode !== 'string' || !reset.oobCode) {
        throw new PreviewError('No matching reset link. Request a password email for that account in the local app first.');
    }

    const link = new URL('/auth/action', app);
    link.search = new URLSearchParams({
        mode: 'resetPassword',
        oobCode: reset.oobCode,
        continueUrl: app + (flow === 'onboarding' ? '/welcome?flow=onboarding' : '/?flow=recovery'),
    });
    // Keep the original one-time link, but pick up template edits on refresh.
    return async () => {
        const template = await readFile(new URL('../email-templates/universal-password.html', import.meta.url), 'utf8');
        const logo = await readFile(new URL('../public/tabletune-logo-email.png', import.meta.url));
        const background = await readFile(new URL('../public/tabletune-email-background.jpg', import.meta.url));

        return template.replace('https://tabletuneio.web.app/tabletune-logo-email.png', 'data:image/png;base64,' + logo.toString('base64'))
            .replace('https://tabletuneio.web.app/tabletune-email-background.jpg', 'data:image/jpeg;base64,' + background.toString('base64'))
            .replace(/%LINK%|%EMAIL%/g, token => escapeText(token === '%LINK%' ? link.href : email));
    };
}

export async function previewEmail(email, flow, request) {
    return (await prepareEmail(email, flow, request))();
}

export async function servePreview(html) {
    const path = '/' + randomUUID();
    const server = createServer(async (req, res) => {
        if (req.method !== 'GET' || req.url !== path || req.headers.host !== server.address().address + ':' + server.address().port) {
            res.writeHead(404).end();
            return;
        }
        let body;
        try {
            body = typeof html === 'function' ? await html() : html;
        } catch {
            res.writeHead(500, {'Cache-Control': 'no-store'}).end('Check the local template and logo, then refresh.');
            return;
        }
        res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            'Referrer-Policy': 'no-referrer',
            'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; frame-ancestors 'none'",
        });
        res.end('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>TableTune local email preview</title><body style="margin:0;background:#0b0e16">' + body + '</body></html>');
    });
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    const timer = setTimeout(() => server.close(), 5 * 60_000);
    server.on('close', () => clearTimeout(timer));
    return {server, url: 'http://127.0.0.1:' + server.address().port + path};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        const {url} = await servePreview(await prepareEmail(process.argv[2], process.argv[3]));
        console.log('Private local preview, available for five minutes. Do not share this address.', url);
    } catch (error) {
        console.error(error instanceof PreviewError ? error.message : 'Cannot open the local preview. Check the template and loopback access.');
        process.exitCode = 1;
    }
}
