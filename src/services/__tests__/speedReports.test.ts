import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

const mocks = vi.hoisted(() => ({emulators: false, trace: vi.fn(), record: vi.fn()}));

vi.mock('@/firebase/emulator-config', () => ({get useFirebaseEmulators() { return mocks.emulators; }}));
vi.mock('firebase/performance', () => ({getPerformance: () => 'monitor', trace: mocks.trace}));
vi.mock('@/utils/idle', () => ({whenIdle: () => Promise.resolve()}));

/** The library is kept after the first use, so every test starts with a fresh copy. */
const open = () => import('@/services/speedReports');

beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    mocks.emulators = false;
    mocks.trace.mockReturnValue({record: mocks.record});
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_APP_VERSION', 'v1.2.0');
    vi.stubGlobal('location', {hostname: 'tabletuneio.web.app'});
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('what is reported', () => {
    test('only the deployed app reports', async () => {
        const {isSpeedReported} = await open();

        expect(isSpeedReported()).toBe(true);

        vi.stubGlobal('location', {hostname: 'localhost'});
        expect(isSpeedReported()).toBe(false);

        vi.stubGlobal('location', {hostname: 'tabletuneio.web.app'});
        mocks.emulators = true;
        expect(isSpeedReported()).toBe(false);

        mocks.emulators = false;
        vi.stubEnv('PROD', false);
        expect(isSpeedReported()).toBe(false);
    });

    test('a time says when it began, how long it took and where it comes from', async () => {
        const {reportSpeed} = await open();

        await reportSpeed('Delete a booking', 2_000, 340, {result: 'saved'});

        expect(mocks.trace).toHaveBeenCalledWith('monitor', 'Delete a booking');
        expect(mocks.record).toHaveBeenCalledWith(performance.timeOrigin + 2_000, 340,
            {attributes: {environment: 'production', device: 'computer', version: 'v1.2.0', result: 'saved'}});
    });

    test.each([
        ['tabletuneio-staging.web.app', '(max-width: 599.95px)', {environment: 'staging', device: 'phone'}],
        ['tabletuneio.web.app', '(pointer: coarse)', {environment: 'production', device: 'tablet'}],
    ])('%s with a screen of %s', async (hostname, matching, expected) => {
        vi.stubGlobal('location', {hostname});
        vi.stubGlobal('matchMedia', (query: string) => ({matches: query === matching}));
        const {reportSpeed} = await open();

        await reportSpeed('Open /dashboard', 0, 100);

        expect(mocks.record).toHaveBeenCalledWith(expect.any(Number), 100, {attributes: expect.objectContaining(expected)});
    });
});

test('nobody notices when a time cannot be reported, and the next one is', async () => {
    const {reportSpeed} = await open();

    mocks.trace.mockImplementationOnce(() => { throw new Error('Blocked'); });

    await expect(reportSpeed('Open /dashboard', 0, 100)).resolves.toBeUndefined();
    expect(mocks.record).not.toHaveBeenCalled();

    await reportSpeed('Open /dashboard', 0, 100);
    expect(mocks.record).toHaveBeenCalledOnce();
});
