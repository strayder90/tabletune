import type {OnboardingFloorMap} from '@/types/firestore';

export interface CreateFloorDialogProps {
    open: boolean;
    onClose: () => void;
    onSubmit: (name: string) => void;
    isSubmitting: boolean;
    /** Floor map data for edit mode. Omit for create mode. */
    floorMap?: OnboardingFloorMap;
    onDelete?: () => void;
    isDeleting?: boolean;
}
