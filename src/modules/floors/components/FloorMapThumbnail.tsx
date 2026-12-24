import {useMemo} from 'react';
import {Box} from '@mui/material';

import FloorDrawing from '@modules/floorEditor/components/FloorDrawing';
import {useTablesByFloorMap} from '@/hooks/tables.hooks';
import type {FloorMap} from '@/types/firestore';
import {tablesAtLevel} from '@/utils/floorLevels';

const WIDTH = 108;
const HEIGHT = 80;

/** The first floor of a map in miniature. Walls and furniture show at once, tables when they have loaded. */
function FloorMapThumbnail({floorMap}: {floorMap: FloorMap}) {
    const {data} = useTablesByFloorMap(floorMap.venueId, floorMap.id);
    const tables = useMemo(() => tablesAtLevel(data ?? [], 1), [data]);
    const {canvasWidth, canvasHeight} = floorMap;

    if (!canvasWidth || !canvasHeight) return null;

    return (
        <Box sx={{width: WIDTH, height: HEIGHT, flexShrink: 0, display: 'grid', placeItems: 'center'}}>
            <FloorDrawing floorMap={floorMap} tables={tables} showLabels={false}
                scale={Math.min(WIDTH / canvasWidth, HEIGHT / canvasHeight)} sx={{borderRadius: 1}}/>
        </Box>
    );
}

export default FloorMapThumbnail;
