import PreviewFloorCanvas, {type PreviewFloorCanvasProps} from '@modules/floorEditor/components/PreviewFloorCanvas';
import {FloorMapNotice, FloorMapPanel} from '@modules/floorEditor/components/FloorMapPanel';

type ReservationMapPanelProps = Omit<PreviewFloorCanvasProps, 'floorMapId'> & {
    floorMapId: string | null | undefined;
    loading: boolean;
    hasFloorMap: boolean;
    notice?: string | null;
};

function ReservationMapPanel({loading, hasFloorMap, floorMapId, notice, ...canvas}: ReservationMapPanelProps) {
    return (
        <FloorMapPanel loading={loading} hasFloorMap={hasFloorMap}>
            {floorMapId && (
                <PreviewFloorCanvas {...canvas} floorMapId={floorMapId}>
                    {notice && <FloorMapNotice message={notice} />}
                </PreviewFloorCanvas>
            )}
        </FloorMapPanel>
    );
}

export default ReservationMapPanel;
