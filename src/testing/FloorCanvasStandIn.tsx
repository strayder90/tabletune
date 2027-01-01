const TABLES = ['t1', 't2'];

interface FloorCanvasStandInProps {
    tableStatusOverride?: Record<string, string>;
    onTableClick?: (tableId: string) => void;
}

/** Stands in for the drawn floor, which needs a real browser: the tables of `seedOrganization` are buttons that say how they look. */
export default function FloorCanvasStandIn({tableStatusOverride = {}, onTableClick}: FloorCanvasStandInProps) {
    return (
        <div data-testid='floor'>
            {TABLES.map((id) => <button key={id} onClick={() => onTableClick?.(id)}>{`${id} ${tableStatusOverride[id] ?? 'free'}`}</button>)}
        </div>
    );
}
