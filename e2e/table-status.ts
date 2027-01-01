import type {Page} from '@playwright/test';

import {expect} from './restaurant';

type Status = 'free' | 'reserved' | 'occupied';

/** What was on the screen in one drawn frame. A floor that is not there has no status. */
interface Frame {
    status: Status | 'gone';
    /** The page said so. */
    announced: boolean;
}

interface Shape {
    id: () => string;
    stroke?: () => string;
    getChildren?: () => Shape[];
    getClientRect: () => {x: number; y: number; width: number; height: number};
}

interface TestWindow {
    Konva?: {stages: {find: (matches: (node: Shape) => boolean) => Shape[]; container: () => HTMLElement}[]};
    reports: {holdAfterSave: boolean; isHeld: boolean; kept: number; release: () => void};
    drawnStatus: (id: string) => Status | 'gone';
    drawnLines: (id: string) => string[];
    frames?: Frame[];
}

/**
 * Prepares a page, before it is opened, so that a test can keep back what the database tells its listeners. Everything here
 * runs in the browser of the test; the app knows nothing of it.
 */
export async function prepareReports(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const view = window as unknown as TestWindow;
        const send = window.fetch;
        let gate = Promise.resolve();
        const reports: TestWindow['reports'] = {holdAfterSave: false, isHeld: false, kept: 0, release: () => undefined};

        view.reports = reports;
        // The borders that the floor draws around its tables.
        const statusOf: Record<string, Status> = {'#9E9E9E': 'free', '#3b82f6': 'reserved', '#FF9800': 'occupied'};

        view.drawnLines = (id) => {
            const table = view.Konva?.stages.at(-1)?.find((node) => node.id() === `canvas-table:${id}`)[0];
            const parts = (node: Shape): Shape[] => [node, ...(node.getChildren?.() ?? []).flatMap(parts)];

            return (table ? parts(table) : []).map((part) => part.stroke?.() ?? '').filter(Boolean);
        };
        view.drawnStatus = (id) => view.drawnLines(id).map((line) => statusOf[line]).find(Boolean) ?? 'gone';

        // A save is one plain request. From before it is sent, or its own report could still slip through.
        const open = XMLHttpRequest.prototype.open;

        XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, ...request: unknown[]) {
            if (String(request[1]).includes(':commit') && reports.holdAfterSave && !reports.isHeld) {
                reports.isHeld = true;
                reports.kept = 0;
                gate = new Promise((resolve) => { reports.release = resolve; });
            }
            Reflect.apply(open, this, request);
        } as typeof open;
        // What the listeners are told arrives as one long stream.
        window.fetch = async (input, init) => {
            const url = input instanceof Request ? input.url : String(input);
            const answer = await send(input, init);

            if (!url.includes('/Listen/channel') || !answer.body) return answer;

            return new Response(answer.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
                transform: async (chunk, controller) => {
                    if (reports.isHeld) reports.kept += 1;
                    await gate;
                    controller.enqueue(chunk);
                },
            })), {status: answer.status, statusText: answer.statusText, headers: answer.headers});
        };
    });
}

/** From the next save on, nothing the database reports reaches the page: neither the change itself nor any other. */
export const holdReportsAfterSave = (page: Page) => page.evaluate(() => { (window as unknown as TestWindow).reports.holdAfterSave = true; });

/** Fails when nothing was held back, because then the test has shown nothing. */
export async function releaseReports(page: Page): Promise<void> {
    await expect.poll(() => page.evaluate(() => (window as unknown as TestWindow).reports.kept)).toBeGreaterThan(0);
    await page.evaluate(() => {
        const {reports} = window as unknown as TestWindow;

        reports.holdAfterSave = false;
        reports.isHeld = false;
        reports.release();
    });
}

/** The colour in which the floor draws a table at this moment. It does not wait. */
export const drawnStatus = (page: Page, tableId: string) => page.evaluate((id) => (window as unknown as TestWindow).drawnStatus(id), tableId);

/** Every colour that a table is drawn with, for a floor that shows no status. */
export const drawnLines = (page: Page, tableId: string) => page.evaluate((id) => (window as unknown as TestWindow).drawnLines(id), tableId);

/** Another page of the app without a reload, which would load everything anew. */
export const goWithin = (page: Page, path: string) => page.evaluate((target) => {
    history.pushState(null, '', target);
    dispatchEvent(new PopStateEvent('popstate'));
}, path);

/** Writes down every frame from now on, so that a table which looks free for a blink of an eye is found out. */
export async function recordTable(page: Page, tableId: string, announcement: string): Promise<void> {
    await page.evaluate(([id, text]) => {
        const view = window as unknown as TestWindow;
        const frames: Frame[] = [];

        view.frames = frames;

        function look() {
            if (view.frames !== frames) return;

            frames.push({status: view.drawnStatus(id!), announced: document.body.textContent.includes(text!)});
            requestAnimationFrame(look);
        }

        look();
    }, [tableId, announcement]);
}

/** Every status the table had, one after the other, and which of them stood there while the page already said that it was saved. */
export async function recordedStatuses(page: Page): Promise<{all: string[]; announced: string[]}> {
    const frames = await page.evaluate(() => (window as unknown as TestWindow).frames ?? []);

    return {
        all: frames.map(({status}) => status).filter((status, index, list) => status !== list[index - 1]),
        announced: [...new Set(frames.filter(({announced}) => announced).map(({status}) => status))],
    };
}

/** Clicks the middle of a table, wherever it stands. */
export async function tapTable(page: Page, tableId: string): Promise<void> {
    await expect.poll(() => drawnStatus(page, tableId)).not.toBe('gone');
    const place = () => page.evaluate((id) => {
        const stage = (window as unknown as TestWindow).Konva!.stages.at(-1)!;
        const table = stage.find((node) => node.id() === `canvas-table:${id}`)[0]!.getClientRect();
        const frame = stage.container().getBoundingClientRect();

        return {x: Math.round(frame.x + table.x + table.width / 2), y: Math.round(frame.y + table.y + table.height / 2)};
    }, tableId);
    let last = await place();

    // The floor finds its size and place only after it appears.
    await expect.poll(async () => {
        const [before, now] = [last, await place()];

        last = now;

        return now.x === before.x && now.y === before.y;
    }).toBe(true);
    await page.mouse.click(last.x, last.y);
}
