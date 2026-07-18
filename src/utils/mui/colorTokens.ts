/**
 * Shared color tokens — single source of truth for custom accent/status colors.
 *
 * These supplement the MUI theme palette (primary, secondary, success, warning, error, info).
 * Use these in module-level constants where theme access isn't available.
 * In sx props, prefer `theme.palette.X` over importing these directly.
 */

// ── Status indicator colors ──
export const STATUS_ACTIVE = '#4CAF50';
export const STATUS_PENDING = '#FFA726';
export const STATUS_DISABLED = '#9E9E9E';
export const STATUS_INACTIVE = '#9E9E9E';

// ── Role avatar colors ──
export const ROLE_VENUE_OWNER = '#7C5CFC';
export const ROLE_MANAGER = '#5B8CFF';
export const ROLE_HOSTESS = '#FF6B9D';
export const ROLE_STAFF = '#4CAF50';
export const ROLE_FALLBACK = '#9E9E9E';

// ── Event accent colors ──
export const ACCENT_BLUE = '#3B82F6';
export const ACCENT_ORANGE = '#F59E0B';
export const ACCENT_GREEN = '#22C55E';
export const ACCENT_PURPLE = '#8B5CF6';

// ── Floor map defaults ──
export const FLOOR_MAP_DEFAULT_BG = '#333333';
export const FLOOR_MAP_INVALID_BG = '#666666';

// ── Gold accent ──
export const GOLD_ACCENT = '#FFB300';

// ── Status background colors (rgba versions) ──
export const STATUS_ACTIVE_BG = 'rgba(76, 175, 80, 0.12)';
export const STATUS_PENDING_BG = 'rgba(255, 167, 38, 0.12)';
export const STATUS_DISABLED_BG = 'rgba(158, 158, 158, 0.10)';
export const STATUS_INACTIVE_BG = 'rgba(158, 158, 158, 0.10)';
