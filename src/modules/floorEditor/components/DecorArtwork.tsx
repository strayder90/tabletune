import {memo} from 'react';
import {Shape} from 'react-konva';

import type {DecorType} from '@/types/firestore';
import {ART_TONES, decorArtwork, type ArtTone} from '@modules/floorEditor/utils/decorArtwork';
import {drawSprite} from '@modules/floorEditor/utils/canvasSprite';

// Room around the 100 × 100 artwork for its shadows.
const MARGIN = 10;

/** Paints the artwork in its 100 × 100 box. `scale` is how large one unit is on screen, which shadows need. */
function paintArtwork(context: CanvasRenderingContext2D, type: DecorType, scale: number) {
    function fill(tone: ArtTone, width: number, height: number, path?: Path2D) {
        const [top, bottom] = ART_TONES[tone];
        const gradient = context.createLinearGradient(0, 0, width * 0.35, height);

        gradient.addColorStop(0, top);
        gradient.addColorStop(1, bottom);
        context.fillStyle = gradient;

        if (path) context.fill(path);
        else context.fill();
    }

    for (const shape of decorArtwork(type)) {
        context.save();

        if ('shadow' in shape && shape.shadow) {
            context.shadowColor = 'rgba(10, 16, 28, 0.55)';
            context.shadowBlur = 4 * scale;
            context.shadowOffsetX = scale;
            context.shadowOffsetY = 2 * scale;
        }
        context.beginPath();

        if (shape.kind === 'line') {
            for (let i = 0; i < shape.points.length; i += 2) context.lineTo(shape.points[i], shape.points[i + 1]);
            context.strokeStyle = shape.color;
            context.lineWidth = shape.width;
            context.stroke();
        } else if (shape.kind === 'rect') {
            context.translate(shape.x, shape.y);
            context.roundRect(0, 0, shape.width, shape.height, shape.radius);
            fill(shape.tone, shape.width, shape.height);
        } else if (shape.kind === 'ellipse') {
            context.translate(shape.x, shape.y);
            context.ellipse(0, 0, shape.rx, shape.ry, 0, 0, Math.PI * 2);
            fill(shape.tone, shape.rx * 2, shape.ry * 2);
        } else fill(shape.tone, 100, 100, new Path2D(shape.data));
        context.restore();
    }
}

export const DecorArtwork = memo(function DecorArtwork({type, width, height}: {type: DecorType; width: number; height: number}) {
    const unitX = width / 100;
    const unitY = height / 100;

    return <Shape width={width} height={height} listening={false} sceneFunc={({_context}) => drawSprite(_context,
        `${type}:${width}x${height}`,
        {x: -MARGIN * unitX, y: -MARGIN * unitY, width: width + 2 * MARGIN * unitX, height: height + 2 * MARGIN * unitY},
        (context, scale) => {
            context.scale(unitX, unitY);
            paintArtwork(context, type, scale * Math.min(unitX, unitY));
        })}/>;
});

