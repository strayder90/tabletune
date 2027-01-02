import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {previewEmail, servePreview} from '../../preview-password-email.mjs';

const email = 'owner+<demo>&@example.test';
const reset = {email, requestType: 'PASSWORD_RESET', oobCode: 'a&b=?#', oobLink: 'https://example.invalid/'};

test('the CLI fails safely without echoing private input for invalid arguments', () => {
    const script = fileURLToPath(new URL('../../preview-password-email.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [script, email, 'external'], {encoding: 'utf8'});
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /Usage:/);
    assert.equal(result.stderr.includes(email), false);
});

for (const [flow, route] of [['onboarding', '/welcome?flow=onboarding'], ['recovery', '/?flow=recovery']]) {
    test(`renders one local ${flow} action and an identical fallback for the latest matching reset`, async () => {
        const html = await previewEmail(email, flow, async (url, options) => {
            assert.equal(url, 'http://127.0.0.1:9099/emulator/v1/projects/demo-tabletune/oobCodes');
            assert.equal(options.redirect, 'error');
            return Response.json({oobCodes: [
                {...reset, oobCode: 'old'}, reset,
                {...reset, requestType: 'VERIFY_EMAIL', oobCode: 'verification'},
                {...reset, email: 'another@example.test', oobCode: 'other'},
            ]});
        });
        assert.match(html, /owner\+&lt;demo&gt;&amp;@example.test/);
        assert.match(html, /src="data:image\/png;base64,iVBOR/);
        assert.match(html, /background-image:url\(data:image\/jpeg;base64,\/9j\//);
        assert.match(html, />TableTune<\/span>/);
        assert.doesNotMatch(html, /https:\/\/tabletuneio\.web\.app/);
        assert.doesNotMatch(html, /Table Tune/);
        assert.doesNotMatch(html, /%EMAIL%|%LINK%|example\.invalid/);
        const links = Array.from(html.matchAll(/href="([^"]+)"/g), match => match[1]);
        const action = new URL(links[0].replaceAll('&amp;', '&'));
        assert.equal(action.origin + action.pathname, 'http://localhost:5174/auth/action');
        assert.deepEqual(Object.fromEntries(action.searchParams), {
            mode: 'resetPassword', oobCode: reset.oobCode, continueUrl: 'http://localhost:5174' + route,
        });
        assert.deepEqual(links, [links[0], links[0], 'mailto:tabletuneio.customercare@outlook.com']);
        assert.ok(html.includes('>' + links[0] + '</a>'));
    });
}

test('rejects unknown flows and missing, malformed or unavailable emulator data', async () => {
    await assert.rejects(previewEmail(email, 'external', assert.fail), /Usage/);
    for (const data of [{}, {oobCodes: [{...reset, oobCode: ''}]}]) {
        await assert.rejects(previewEmail(email, 'recovery', async () => Response.json(data)), /No matching/);
    }
    for (const response of [Response.json({oobCodes: {}}), new Response('', {status: 503})]) {
        await assert.rejects(previewEmail(email, 'recovery', async () => response), /local demo Auth emulator/);
    }
});

test('refresh renders the latest template and recovers after a missing asset', async t => {
    let revision = 0;
    const {url, server} = await servePreview(async () => {
        if (++revision === 2) throw new Error('private');
        return '<p>Revision ' + revision + '</p>';
    });
    t.after(() => server.close());
    assert.match(await (await fetch(url)).text(), /Revision 1/);
    const failed = await fetch(url);
    assert.equal(failed.status, 500);
    assert.doesNotMatch(await failed.text(), /private/);
    assert.match(await (await fetch(url)).text(), /Revision 3/);
});

test('serves the preview only at a private loopback path without caching or referring', async t => {
    const {url, server} = await servePreview('<p>Preview</p>');
    t.after(() => server.close());
    assert.equal(new URL(url).hostname, '127.0.0.1');
    assert.equal((await fetch(new URL('/', url))).status, 404);
    assert.equal((await fetch(url, {method: 'POST'})).status, 404);
    const response = await fetch(url);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
    assert.match(await response.text(), /<p>Preview<\/p>/);
});
