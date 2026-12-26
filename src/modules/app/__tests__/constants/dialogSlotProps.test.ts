import {describe, expect, test} from 'vitest';

import {dialogPaperSx, dialogSlotProps} from '@modules/app/constants/dialogSlotProps';
import {theme} from '@utils/mui/theme';

describe('dialogSlotProps', () => {
    test('dialogPaperSx applies glassmorphism paper surface from theme tokens', () => {
        const paperSx = dialogPaperSx(theme);

        expect(paperSx.borderRadius).toBe(3);
        expect(paperSx.overflow).toBe('hidden');
        expect(paperSx.background).toContain('linear-gradient');
        expect(paperSx.background).toContain(theme.palette.background.paper);
        expect(paperSx.border).toBe('1px solid rgba(255, 255, 255, 0.08)');
    });

    test('backdrop sx dims and blurs the screen behind the dialog', () => {
        expect(dialogSlotProps).toHaveProperty('backdrop.sx', {
            backgroundColor: 'rgba(5, 8, 15, 0.72)',
            backdropFilter: 'blur(8px)',
        });
    });

    test('paper sx references the shared dialogPaperSx (single source)', () => {
        expect(dialogSlotProps).toHaveProperty('paper.sx', dialogPaperSx);
    });
});