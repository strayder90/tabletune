/** Which database a load test talks to. */
interface Target {
    projectId: string;
    apiKey: string;
    /** The emulators in this container, and not a project in the cloud. */
    isLocal: boolean;
    /** Keeps the data of several computers apart that work on one project. */
    machine: number;
}

const DEMO = 'demo-tabletune';
/** Live data is in a project called tabletuneio. Only a name made for load tests is let through, so a typing mistake cannot reach it. */
const MADE_FOR_LOAD_TESTS = /^tabletune-load-[a-z0-9-]+$/;
const LOCAL = /^(localhost|127\.0\.0\.1):\d+$/;

/**
 * The local emulators, unless the environment names a project in the cloud, and names it twice. That costs money, so
 * only the owner of TableTune starts it: see docs/performance/cloud-load-test.md.
 */
export function chooseTarget(env: Record<string, string | undefined>): Target {
    const {LOAD_PROJECT: projectId, LOAD_CONFIRM: confirmation, LOAD_API_KEY: apiKey, LOAD_MACHINE: machine} = env;
    const emulators = [env.FIRESTORE_EMULATOR_HOST, env.FIREBASE_AUTH_EMULATOR_HOST];

    if (!projectId) {
        if (!emulators.every((host) => LOCAL.test(host ?? ''))) throw new Error('No local emulators. Start this with "npm run perf:load" or "npm run perf:scale".');

        return {projectId: DEMO, apiKey: 'demo-tabletune-api-key', isLocal: true, machine: 0};
    }
    if (!MADE_FOR_LOAD_TESTS.test(projectId)) throw new Error('A load test only runs in a project called "tabletune-load-…", never in the one with live data.');
    if (confirmation !== projectId) throw new Error('This costs money. Repeat the name of the project in LOAD_CONFIRM.');
    if (emulators.some(Boolean)) throw new Error('Either a project in the cloud or the emulators, not both.');
    if (!apiKey) throw new Error('LOAD_API_KEY is missing: the web API key of the test project.');
    if (machine !== undefined && !/^\d{1,3}$/.test(machine)) throw new Error('LOAD_MACHINE has to be a number.');

    return {projectId, apiKey, isLocal: false, machine: Number(machine ?? 0)};
}

/**
 * A login goes to the project of the key, whatever the project is called here. So Google is asked whose key it is, before
 * anybody logs in: with the key of the live app the logins would knock on live accounts.
 */
export async function confirmKey({projectId, apiKey, isLocal}: Target, ask: typeof fetch = fetch): Promise<void> {
    if (isLocal) return;
    const answer = await ask(`https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(apiKey)}`);

    if (!answer.ok) throw new Error(`Google does not accept LOAD_API_KEY (${answer.status}).`);
    const {authorizedDomains = []} = await answer.json() as {authorizedDomains?: string[]};

    if (!authorizedDomains.includes(`${projectId}.firebaseapp.com`)) throw new Error('LOAD_API_KEY belongs to another project.');
}
