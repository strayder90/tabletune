import type {StructureElement} from '@/types/firestore';
import {STRUCTURE_LABEL, structureAppearance} from '@modules/floorEditor/utils/structureAppearance';

interface StructurePreviewProps {
    element: StructureElement;
    scale: number;
    left: number;
    top: number;
    zIndex?: number;
}

/** SVG twin of the canvas drawing in StructureLayer, for previews that do not load Konva. */
function StructurePreview({element, scale, left, top, zIndex}: StructurePreviewProps) {
    const {type, width, height, rotation, color} = element;
    const {opacity, radius, dash, mark, label} = structureAppearance(element);

    return (
        <svg
            aria-hidden='true'
            data-structure={type}
            viewBox={`0 0 ${width} ${height}`}
            style={{
                position: 'absolute', pointerEvents: 'none', overflow: 'visible', zIndex, left, top,
                width: width * scale, height: height * scale,
                transform: `rotate(${rotation}deg)`, transformOrigin: 'top left',
            }}
        >
            <rect width={width} height={height} rx={radius} fill={color} stroke={color} strokeWidth={2}
                opacity={opacity} strokeDasharray={dash?.join(' ')}/>
            {mark && <path d={mark.path} fill='none' stroke={mark.stroke} strokeWidth={mark.strokeWidth}/>}
            {label && (
                <text x={width / 2} y={height / 2} textAnchor='middle' dominantBaseline='central'
                    fill={STRUCTURE_LABEL.fill} fontSize={STRUCTURE_LABEL.fontSize} fontWeight='bold'>{label}</text>
            )}
        </svg>
    );
}

export default StructurePreview;
