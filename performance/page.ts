import type {CDPSession, Page} from '@playwright/test';

import {VENUE} from '../e2e/organization';
import type {Metric} from './metrics';
import {record} from './record';

/** What has to be on the screen, or gone from it. */
export interface Sight {
    css?: string;
    /** A regular expression that the text of the element has to match. */
    text?: string;
    gone?: boolean;
    atLeast?: number;
    /** Tables that the canvas in front has drawn. */
    drawnTables?: number;
    /** Id of a table that the canvas in front has drawn. */
    drawnTable?: string;
    /** Nothing may still be loading. */
    settled?: boolean;
    /** Last part of the address. */
    path?: string;
}

interface Reached {at: number; startedAt: number | null; respondedAt: number | null}
interface Frames {count: number; mean: number; slowest: number; dropped: number}
interface CanvasNode {id: () => string; getClientRect: () => {x: number; y: number; width: number; height: number}}
interface Canvas {find: (what: string | ((node: CanvasNode) => boolean)) => CanvasNode[]; container: () => HTMLElement}
interface PerfTools {
    middleOf: (tableId: string) => {x: number; y: number};
    /** Starts looking. Answers whether everything is there already. */
    expect: (sights: Sight[], limit: number) => boolean;
    reached: () => Promise<Reached>;
    startFrames: () => void;
    stopFrames: () => Frames;
}

declare global {
    interface Window {
        probes: Record<string, number>;
        perf: PerfTools;
        /** Only in the build for measurements, and only once the app has started. */
        stopListening?: () => void;
    }
}

const LIMIT_MS = 30_000;

/**
 * Runs in the page before the app does. Playwright's own waiting looks at growing intervals, up to half a second apart,
 * so it reports a page that is ready after 300 ms as 800 ms. This looks at every frame, and reads the clock after the
 * browser has painted it.
 */
function install() {
    const stats: Record<string, number> = window.probes = {commits: 0, renderMs: 0, queries: 0, fetches: 0, reads: 0, docs: 0, listeners: 0, liveDocs: 0,
        longTasks: 0, longestTask: 0, blockingMs: 0, cls: 0};
    let startedAt: number | null = null;
    let respondedAt: number | null = null;
    let frames: number[] | null = null;
    let reaching: Promise<Reached>;
    const painted = (then: () => void) => {
        const {port1, port2} = new MessageChannel();

        port1.onmessage = then;
        port2.postMessage(null);
    };

    new PerformanceObserver((list) => {
        for (const {duration} of list.getEntries()) {
            stats.longTasks!++;
            stats.longestTask = Math.max(stats.longestTask!, duration);
            stats.blockingMs! += duration - 50;
        }
    }).observe({type: 'longtask', buffered: true});
    new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {hadRecentInput: boolean; value: number})[]) {
            if (!entry.hadRecentInput) stats.cls! += entry.value;
        }
    }).observe({type: 'layout-shift', buffered: true});

    // The time of the event itself, so that nothing the benchmark does before or after counts.
    for (const type of ['pointerdown', 'click', 'keydown', 'input']) {
        window.addEventListener(type, ({timeStamp}) => {
            startedAt ??= timeStamp;
            if (type === 'pointerdown' || respondedAt !== null) return;
            respondedAt = -1;
            requestAnimationFrame(() => painted(() => { respondedAt = performance.now() - timeStamp; }));
        }, {capture: true, passive: true});
    }

    const isVisible = (element: Element) => element.checkVisibility({opacityProperty: true, visibilityProperty: true}) && element.getClientRects().length > 0;
    const count = ({css, text}: Sight) => {
        const wanted = text === undefined ? null : new RegExp(text);

        return [...document.querySelectorAll(css!)].filter((element) => (!wanted || wanted.test(element.textContent ?? '')) && isVisible(element)).length;
    };
    const canvas = () => (window as unknown as {Konva?: {stages: Canvas[]}}).Konva?.stages.at(-1);
    const findTable = (id: string) => canvas()?.find((node) => node.id() === 'canvas-table:' + id)[0];
    const isThere = (sight: Sight): boolean => {
        if (sight.path && !location.pathname.endsWith(sight.path)) return false;
        if (sight.settled && count({css: '[role=progressbar]'})) return false;
        if (sight.drawnTables && (canvas()?.find('.table-seats').length ?? 0) < sight.drawnTables) return false;
        if (sight.drawnTable && !findTable(sight.drawnTable)) return false;
        if (!sight.css) return true;

        return sight.gone ? count(sight) === 0 : count(sight) >= (sight.atLeast ?? 1);
    };

    const reach = (sights: Sight[], limit: number) => new Promise<Reached>((resolve, reject) => {
        const armedAt = performance.now();
        const look = () => {
            if (sights.every(isThere)) {
                painted(() => {
                    const at = performance.now();
                    const answer = () => respondedAt === -1 ? setTimeout(answer, 5) : resolve({at, startedAt, respondedAt});

                    answer();
                });
            } else if (performance.now() - armedAt > limit) {
                reject(new Error('Timeout: not reached ' + JSON.stringify(sights.filter((sight) => !isThere(sight)))));
            } else requestAnimationFrame(look);
        };

        requestAnimationFrame(look);
    });

    window.perf = {
        expect: (sights, limit) => {
            startedAt = respondedAt = null;
            reaching = reach(sights, limit);
            // Whoever asks for the outcome hears of a failure; until then it is not an error of the page.
            reaching.catch(() => undefined);

            return sights.every(isThere);
        },
        reached: () => reaching,
        middleOf: (tableId) => {
            const frame = canvas()!.container().getBoundingClientRect();
            const box = findTable(tableId)!.getClientRect();

            return {x: frame.x + box.x + box.width / 2, y: frame.y + box.y + box.height / 2};
        },
        startFrames: () => {
            const seen: number[] = [];
            const next = (time: number) => {
                if (frames !== seen) return;
                frames.push(time);
                requestAnimationFrame(next);
            };

            frames = seen;
            requestAnimationFrame(next);
        },
        stopFrames: () => {
            const gaps = (frames ?? []).slice(1).map((time, index) => time - frames![index]!);

            frames = null;

            return {count: gaps.length, mean: gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length, slowest: Math.max(...gaps),
                dropped: gaps.filter((gap) => gap > 25).length};
        },
    };
}

/**
 * The emulator never forgets the listeners of a browser, not even after its window is closed, and every write waits for
 * all of them: after 60 page loads saving took four times as long. So a page stops its listeners before it is left,
 * outside of what is measured.
 */
function stopListeningBeforeLeaving(page: Page): void {
    const goto = page.goto.bind(page);

    page.goto = async (url, options) => {
        await stopListening(page);

        return goto(url, options);
    };
}

async function stopListening(page: Page): Promise<void> {
    await page.evaluate(() => window.stopListening?.());
    await page.waitForTimeout(50);
}

/** A row in the table of venues, or on a phone the button on its card. */
export const venueChoice = (page: Page, isPhone: boolean, name = VENUE) => isPhone
    ? page.locator('.MuiPaper-root, .MuiCard-root').filter({has: page.getByRole('heading', {name, exact: true})}).getByRole('button', {name: 'Choose Venue'}).last()
    : page.getByRole('cell', {name, exact: true});

/** Closes the window without leaving its listeners behind in the emulator. */
export async function close(page: Page): Promise<void> {
    await stopListening(page);
    await page.context().close();
}

/**
 * From the clock of a page to the one of this process. The clock on the wall would be simpler, but it can be set back at
 * any time: WSL does that by up to a second.
 */
async function clockOffset(page: Page): Promise<number> {
    const answers: {delay: number; offset: number}[] = [];

    for (let i = 0; i < 9; i++) {
        const before = performance.now();
        const theirs = await page.evaluate(() => performance.now());
        const after = performance.now();

        answers.push({delay: after - before, offset: (before + after) / 2 - theirs});
    }

    return answers.reduce((best, answer) => answer.delay < best.delay ? answer : best).offset;
}

export class Stopwatch {
    private readonly page: Page;
    private readonly prefix: string;
    private readonly cdp: CDPSession;
    /** Nothing is recorded meanwhile, so that the first visit of everything does not count as a normal one. */
    isWarmingUp = false;
    /** How often in a row each measurement timed out. */
    private readonly timeouts = new Map<string, number>();

    private constructor(page: Page, prefix: string, cdp: CDPSession) {
        this.page = page;
        this.prefix = prefix;
        this.cdp = cdp;
    }

    static async on(page: Page, prefix: string, slowdown = 1): Promise<Stopwatch> {
        const cdp = await page.context().newCDPSession(page);

        await page.addInitScript(install);
        stopListeningBeforeLeaving(page);
        await cdp.send('Network.enable');
        await cdp.send('Emulation.setCPUThrottlingRate', {rate: slowdown});

        return new Stopwatch(page, prefix, cdp);
    }

    /** Loads an address and measures from the start of that until everything is painted. */
    async open(name: string, url: string, sights: Sight[], metric: Metric = 'operation'): Promise<boolean> {
        return this.keep(name, metric, async () => {
            await this.page.goto(url, {waitUntil: 'commit'});
            await this.expect(sights);
            const {at} = await this.page.evaluate(() => window.perf.reached());

            const diagnostics = await this.diagnose();

            if (!this.isWarmingUp) record({name: this.prefix + name + ' layout shift', metric: 'cls', value: diagnostics.cls!});

            return {value: at, diagnostics};
        });
    }

    /** Like `open` with an empty browser cache, and optionally over a slow connection. */
    async openCold(name: string, url: string, sights: Sight[], phoneNetwork = false): Promise<void> {
        await this.cdp.send('Network.clearBrowserCache');
        if (phoneNetwork) {
            // Lighthouse's "slow 4G".
            await this.cdp.send('Network.emulateNetworkConditions', {offline: false, latency: 150, downloadThroughput: 1_638_400 / 8, uploadThroughput: 768_000 / 8});
        }
        await this.open(name, url, sights);
        if (phoneNetwork) await this.cdp.send('Network.emulateNetworkConditions', {offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1});
    }

    /** Measures from the first event of the action until everything is painted. `countsWork` also says what was read and calculated for it. */
    async act(name: string, metric: Metric, action: () => Promise<unknown>, sights: Sight[], countsWork = false): Promise<void> {
        let response: number | null = null;
        const work = () => this.page.evaluate(() => ({...window.probes}));
        const before = countsWork ? await work() : null;


        const isDone = await this.keep(name, metric, async () => {
            if (await this.expect(sights)) throw new Error('Already on the screen before the action');
            await action();
            const {at, startedAt, respondedAt} = await this.page.evaluate(() => window.perf.reached());

            if (startedAt === null) throw new Error('The action caused no event');
            response = respondedAt;

            if (!before) return {value: at - startedAt};
            const after = await work();

            return {value: at - startedAt, diagnostics: Object.fromEntries(['docs', 'reads', 'renderMs', 'blockingMs'].map((key) => [key, after[key]! - before[key]!]))};
        });

        if (!isDone || response === null || this.isWarmingUp) return;
        record({name: this.prefix + 'any interaction, next paint', metric: 'inp', value: response});
        record({name: this.prefix + (metric === 'search' ? 'typing' : 'button') + ' feedback', metric: metric === 'search' ? 'input' : 'feedback', value: response});
    }

    /** Waits without measuring, for what a measurement needs first. That may take longer than what is measured. */
    async wait(sights: Sight[]): Promise<void> {
        await this.expect(sights, this.page, 3 * LIMIT_MS);
        await this.page.evaluate(() => window.perf.reached());
    }

    private expect(sights: Sight[], page = this.page, limit = LIMIT_MS): Promise<boolean> {
        return page.evaluate(([wanted, wait]) => window.perf.expect(wanted, wait), [sights, limit] as const);
    }

    /** Measures from the first event of the action here until a colleague sees the outcome on another page. */
    async share(name: string, action: () => Promise<unknown>, here: Sight[], colleague: Page, there: Sight[]): Promise<void> {
        await this.keep(name, 'operation', async () => {
            if (await this.expect(there, colleague)) throw new Error('The colleague saw it before the action');
            await this.expect(here);
            await action();
            const [mine, theirs] = await Promise.all([this.page, colleague].map((page) => page.evaluate(() => window.perf.reached())));

            return {value: theirs!.at + await clockOffset(colleague) - mine!.startedAt! - await clockOffset(this.page)};
        });
    }

    /** The average time between two frames while something moves. */
    async smoothness(name: string, movement: () => Promise<unknown>): Promise<void> {
        await this.keep(name, 'frame', async () => {
            await this.page.evaluate(() => window.perf.startFrames());
            await movement();
            const {mean, ...diagnostics} = await this.page.evaluate(() => window.perf.stopFrames());

            return {value: mean, diagnostics};
        });
    }

    /** Scrolls like a finger or a wheel, from the middle of an element. */
    async scroll(css: string, distance: {xDistance?: number; yDistance?: number}): Promise<void> {
        const box = (await this.page.locator(css).first().boundingBox())!;
        const view = this.page.viewportSize()!;

        // After an earlier scroll the element may be above the screen.
        await this.cdp.send('Input.synthesizeScrollGesture', {
            x: Math.min(box.x + box.width / 2, view.width - 20), y: Math.min(Math.max(box.y + box.height / 2, view.height / 2), view.height - 120), ...distance, speed: 1200,
        });
    }

    private async diagnose(): Promise<Record<string, number>> {
        const seen = await this.page.evaluate(() => {
            const requests = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
            const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];

            return {...window.probes, domReady: navigation!.domContentLoadedEventEnd, nodes: document.querySelectorAll('*').length, requests: requests.length,
                transferredKiB: requests.reduce((sum, {transferSize}) => sum + transferSize, 0) / 1024};
        });

        // Without this the number says more about when the browser last cleaned up than about the app.
        await this.cdp.send('HeapProfiler.collectGarbage');
        const {usedSize} = await this.cdp.send('Runtime.getHeapUsage');

        return {...seen, heapMiB: usedSize / 1_048_576};
    }

    /** A failure becomes a result as well, so that it cannot look like a benchmark that was never run. */
    private async keep(name: string, metric: Metric, measure: () => Promise<{value: number; diagnostics?: Record<string, number>}>): Promise<boolean> {
        const fullName = this.prefix + name;
        const timeouts = this.timeouts.get(name) ?? 0;

        // Twice in a row is an answer. Trying on would take half a minute each time.
        if (timeouts >= 2) return false;

        try {
            const result = await measure();

            this.timeouts.delete(name);

            if (!this.isWarmingUp) record({name: fullName, metric, ...result});

            return true;
        } catch (error) {
            const reason = error instanceof Error ? error.message.split('\n')[0]! : String(error);

            const isTimeout = /timeout/i.test(reason);

            if (isTimeout) this.timeouts.set(name, timeouts + 1);
            record({name: fullName, metric, error: isTimeout ? 'timeout' : 'failure', reason});

            return false;
        }
    }
}
