interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}

// A picture is reused until the zoom outgrows it by this much, and is never enlarged, so it stays sharp.
const SCALE_STEP = 1.25;
const MAX_SPRITES = 400;
const MAX_SPRITE_SIDE = 1024;

const sprites = new Map<string, HTMLCanvasElement>();

/** The prepared size for a zoom level: the next step up. */
export function spriteScale(scale: number): number {
    // The rounding keeps an exact step from being pushed to the next one.
    return SCALE_STEP ** Math.ceil(Number((Math.log(scale) / Math.log(SCALE_STEP)).toFixed(6)));
}

/**
 * Draws `paint` as a ready-made picture. Objects with the same `key` share it, so a floor with 150 equal tables works out
 * their chairs, gradients and shadows once instead of 150 times per frame.
 *
 * `paint` gets the scale it is drawn at, because the canvas measures shadows in screen pixels.
 */
export function drawSprite(target: CanvasRenderingContext2D, key: string, box: Box,
    paint: (_context: CanvasRenderingContext2D, _scale: number) => void) {
    // Read from the canvas and not from Konva, so image exports get their own, larger picture.
    const {a, b, c, d} = target.getTransform();
    const scale = spriteScale(Math.max(Math.hypot(a, b), Math.hypot(c, d)));
    const width = Math.ceil(box.width * scale);
    const height = Math.ceil(box.height * scale);

    if (!Number.isFinite(scale) || !width || !height) return;

    if (Math.max(width, height) > MAX_SPRITE_SIDE) {
        target.save();
        paint(target, Math.max(Math.hypot(a, b), Math.hypot(c, d)));
        target.restore();

        return;
    }
    const id = `${key}@${scale}`;
    let sprite = sprites.get(id);

    if (!sprite) {
        sprite = document.createElement('canvas');
        sprite.width = width;
        sprite.height = height;
        const context = sprite.getContext('2d')!;

        context.scale(scale, scale);
        context.translate(-box.x, -box.y);
        paint(context, scale);

        // The oldest one is the first in the map.
        if (sprites.size >= MAX_SPRITES) sprites.delete(sprites.keys().next().value!);
    } else sprites.delete(id);
    sprites.set(id, sprite);
    target.drawImage(sprite, box.x, box.y, width / scale, height / scale);
}
