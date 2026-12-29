import {gzipSync} from 'node:zlib';

import {defineConfig, mergeConfig, type Plugin} from 'vite';

import base from '../vite.config';

const ONLY_THIS_MACHINE = "default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self' http://127.0.0.1:* http://*.localhost:*";

/**
 * The app as customers get it, minified and with production React, but it can only reach local emulators. The app itself
 * refuses emulators outside development; that check is lifted here, in a build that nothing deploys, and nowhere else.
 */
const isolated: Plugin = {
    name: 'isolated-build', enforce: 'pre',
    configResolved(config) {
        if (config.envDir !== false || process.env.VITE_USE_FIREBASE_EMULATORS !== 'true') {
            throw new Error('A benchmark build must not read any environment file. Use performance/run.sh');
        }
    },
    transform(code, id) {
        if (id.endsWith('/src/firebase/emulator-config.ts')) return replace(code, id, '&& !import.meta.env.DEV', '&& false');
    },
    // The browser itself refuses every other address, whatever the code asks for.
    transformIndexHtml: () => [{tag: 'meta', attrs: {'http-equiv': 'Content-Security-Policy', content: ONLY_THIS_MACHINE}, injectTo: 'head-prepend'}],
    generateBundle(_, bundle) {
        const code = Object.values(bundle).map((file) => file.type === 'chunk' ? file.code : '').join('\n');

        if (!code.includes('demo-tabletune')) throw new Error('This build does not use the demo project');
    },
};

/** Counts the listeners and remembers how to stop them, see `stopListeningBeforeLeaving` in page.ts. */
const LISTEN = `
const stops: Set<() => void> = new Set();
(window as any).stopListening = () => { for (const stop of [...stops]) stop(); };
function listen(...args: any[]): () => void {
    const end = (onSnapshot as any)(...args);
    const stop = () => { stops.delete(stop); end(); };
    (window as any).probes.listeners++;
    stops.add(stop);
    return stop;
}`;

/** Counts what the app does. A probe that no longer finds its place stops the build instead of counting nothing. */
const probes: Plugin = {
    name: 'benchmark-probes', enforce: 'pre',
    transform(code, id) {
        if (id.endsWith('/src/main.tsx')) {
            return 'import {Profiler} from "react";\n' + replace(code, id, '<App/>',
                '<Profiler id="app" onRender={(_,phase,ms)=>{window.probes.commits++;window.probes.renderMs+=ms}}><App/></Profiler>');
        }
        if (id.endsWith('/src/utils/react-query/queryClient.ts')) {
            return code + '\nqueryClient.getQueryCache().subscribe(e=>{if(e.type==="added")window.probes.queries++;if(e.action?.type==="fetch")window.probes.fetches++});';
        }
        if (id.endsWith('/src/services/liveReads.ts')) {
            // After the first answer only changed documents are sent, and only those are paid for.
            return replace(replace(code, id, 'onSnapshot(', 'listen('), id, 'WITH_METADATA, (snapshot) => {',
                'WITH_METADATA, (snapshot) => {window.probes.liveDocs+=snapshot.docChanges?snapshot.docChanges().length:Number(snapshot.exists());')
                + LISTEN;
        }
        if (id.endsWith('/src/services/timedReads.ts')) {
            return replace(code, id, 'return withTimeLimit(', 'window.probes.reads++;return withTimeLimit(')
                .replace(/return withTimeLimit\((.*)\);/g, 'return withTimeLimit($1).then(s=>{window.probes.docs+=s.size??Number(s.exists());return s});');
        }
    },
};

function replace(code: string, id: string, needle: string, replacement: string): string {
    if (!code.includes(needle)) throw new Error('Update the performance probes for ' + id);

    return code.replaceAll(needle, replacement);
}

/** Hosting compresses the app, `vite preview` does not, and on a slow connection that decides how long a start takes. */
const compressed: Plugin = {
    name: 'compressed-preview',
    configurePreviewServer({config, middlewares}) {
        const known = new Map<string, Promise<Buffer>>();

        middlewares.use((request, response, next) => {
            const path = (request.url ?? '').split('?')[0]!;

            if (!/^\/assets\/[\w.-]+\.(js|css)$/.test(path)) return next();
            if (!known.has(path)) {
                known.set(path, import('node:fs/promises').then(async ({readFile}) => gzipSync(await readFile(config.build.outDir + path))));
            }
            known.get(path)!.then((body) => {
                response.setHeader('Content-Type', path.endsWith('.js') ? 'text/javascript' : 'text/css');
                response.setHeader('Content-Encoding', 'gzip');
                response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
                response.end(body);
            }, next);
        });
    },
};

export default mergeConfig(base, defineConfig({
    plugins: [isolated, probes, compressed],
    // Production React leaves out the timings unless it is asked for them.
    resolve: {alias: [{find: /^react-dom\/client$/, replacement: 'react-dom/profiling'}]},
}));
