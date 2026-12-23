export interface GuideBox {
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface AxisGuide {
    /** How far to move the dragged box so it lines up. */
    delta: number;
    /** Where the guide line is drawn, and how far it reaches along the other axis. */
    at: number;
    from: number;
    to: number;
}

function axisGuide(moving: GuideBox, others: GuideBox[], tolerance: number, vertical: boolean): AxisGuide | null {
    const start = (box: GuideBox) => vertical ? box.left : box.top;
    const size = (box: GuideBox) => vertical ? box.width : box.height;
    const crossStart = (box: GuideBox) => vertical ? box.top : box.left;
    const crossEnd = (box: GuideBox) => vertical ? box.top + box.height : box.left + box.width;
    const stops = (box: GuideBox) => [start(box), start(box) + size(box) / 2, start(box) + size(box)];
    let best: {delta: number; at: number} | null = null;

    for (const other of others) {
        for (const at of stops(other)) {
            for (const stop of stops(moving)) {
                const delta = at - stop;

                if (Math.abs(delta) <= tolerance && (!best || Math.abs(delta) < Math.abs(best.delta))) best = {delta, at};
            }
        }
    }

    if (!best) return null;
    const {at} = best;
    const aligned = [moving, ...others.filter((other) => stops(other).some((stop) => Math.abs(stop - at) < 0.01))];

    return {...best, from: Math.min(...aligned.map(crossStart)), to: Math.max(...aligned.map(crossEnd))};
}

/** The nearest edge or centre alignment on each axis, or null when nothing is within the tolerance. */
export function alignmentGuides(moving: GuideBox, others: GuideBox[], tolerance: number) {
    return {vertical: axisGuide(moving, others, tolerance, true), horizontal: axisGuide(moving, others, tolerance, false)};
}

export function unionBox(boxes: GuideBox[]): GuideBox {
    const left = Math.min(...boxes.map((box) => box.left));
    const top = Math.min(...boxes.map((box) => box.top));

    return {left, top, width: Math.max(...boxes.map((box) => box.left + box.width)) - left,
        height: Math.max(...boxes.map((box) => box.top + box.height)) - top};
}

export function boxesOverlap(a: GuideBox, b: GuideBox): boolean {
    return a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
}
