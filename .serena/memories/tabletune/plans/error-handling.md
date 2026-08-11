# Error Dialog Implementation Plan

## Components to create:
1. `src/modules/app/utils/errorMessages.ts` — maps errors to human-readable messages
2. `src/modules/app/components/ErrorDialog.tsx` — MUI Dialog with Error icon, message, Cancel + Back to page buttons

## Files to update:
- StaffPage.tsx — 3 mutation errors → show ErrorDialog
- VenuesPage.tsx — 1 mutation error → show ErrorDialog  
- TableLayer.tsx — remove console.error, keep query invalidation
- useAppUpdate.ts — SW registration error → silently handle
- useFirestoreMutation.ts — example hook, update comment
