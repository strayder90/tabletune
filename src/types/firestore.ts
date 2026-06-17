import type {Timestamp} from 'firebase/firestore';

// ── Union Types ──

export type VenueType = 'nightclub' | 'restaurant' | 'catering' | 'bar' | 'lounge' | 'other';

export type TableShape = 'round' | 'square' | 'rectangle' | 'vip_booth';

/** free → reserved → confirmed → occupied → free (ADR-009) */
export type TableStatus = 'free' | 'reserved' | 'confirmed' | 'occupied';

// ── Interfaces ──

export interface Organization {
    id: string;
    name: string;
    type: VenueType;
    ownerId: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface Venue {
    id: string;
    organizationId: string;
    name: string;
    type: VenueType;
    address: string;
    ownerId: string;
    active: boolean;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface Table {
    id: string;
    venueId: string;
    floorMapId: string | null;
    label: string;
    capacity: number;
    shape: TableShape;
    status: TableStatus;
    currentReservationId: string | null;
    positionX: number | null;
    positionY: number | null;
    width: number | null;
    height: number | null;
    rotation: number | null;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface FloorMap {
    id: string;
    venueId: string;
    organizationId: string;
    name: string;
    activeMap: boolean;
    canvasWidth: number;
    canvasHeight: number;
    gridStep: number;
    backgroundColor: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

// ── Input Types ──

export interface CreateOrganizationInput {
    name: string;
    type: VenueType;
    ownerId: string;
}

export interface UpdateOrganizationInput {
    name?: string;
    type?: VenueType;
}

export interface CreateVenueInput {
    organizationId: string;
    name: string;
    type: VenueType;
    address: string;
    ownerId: string;
    active: boolean;
}

export interface UpdateVenueInput {
    name?: string;
    type?: VenueType;
    address?: string;
    active?: boolean;
}

export interface CreateTableInput {
    venueId: string;
    floorMapId?: string | null;
    label: string;
    capacity: number;
    shape: TableShape;
    positionX?: number | null;
    positionY?: number | null;
    width?: number | null;
    height?: number | null;
    rotation?: number | null;
}

export interface UpdateTableInput {
    floorMapId?: string | null;
    label?: string;
    capacity?: number;
    shape?: TableShape;
    status?: TableStatus;
    currentReservationId?: string | null;
    positionX?: number | null;
    positionY?: number | null;
    width?: number | null;
    height?: number | null;
    rotation?: number | null;
}

export interface CreateFloorMapInput {
    venueId: string;
    organizationId: string;
    name: string;
    activeMap?: boolean;
    canvasWidth: number;
    canvasHeight: number;
    gridStep: number;
    backgroundColor?: string;
}

export interface UpdateFloorMapInput {
    name?: string;
    activeMap?: boolean;
    canvasWidth?: number;
    canvasHeight?: number;
    gridStep?: number;
    backgroundColor?: string;
}
