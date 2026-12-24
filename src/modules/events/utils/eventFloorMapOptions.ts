import type {Event, FloorMap} from '@/types/firestore';

interface FloorMapOption {
    id: string;
    name: string;
}

/**
 * Floor maps the event form offers: the active ones, plus the one the event already uses.
 * That one stays selectable after it was deactivated, so an existing event keeps its floor map.
 */
export function eventFloorMapOptions(floorMaps: FloorMap[], event: Event | null): FloorMapOption[] {
    const active = floorMaps.filter(({activeMap}) => activeMap).map(({id, name}) => ({id, name}));
    const currentId = event?.floorMapSnapshotId;

    if (!currentId || active.some(({id}) => id === currentId)) return active;

    const current = floorMaps.find(({id}) => id === currentId);
    // Some events point at their own copy of a floor map, which is not in the venue's list.
    const name = current ? `${current.name} (inactive)` : event.floorMapName || 'Current floor map';

    return [{id: currentId, name}, ...active];
}
