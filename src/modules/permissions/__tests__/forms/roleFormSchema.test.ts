import {describe, expect, test} from 'vitest';

import {DEFAULT_ROLE_FORM_VALUES, roleFormSchema} from '@/modules/permissions/forms/roleFormSchema';

describe('roleFormSchema', () => {
    test('defaults to empty name, description and no permissions', () => {
        expect(DEFAULT_ROLE_FORM_VALUES).toEqual({
            name: '',
            description: '',
            permissionIds: [],
        });
    });

    test('accepts a valid custom role', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host',
            description: 'Manages the door list',
            permissionIds: ['reservations.view', 'reservations.create'],
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.name).toBe('Door Host');
        }
    });

    test('trims name and description on parse', () => {
        const result = roleFormSchema.safeParse({
            name: '  Door Host  ',
            description: '  With padding  ',
            permissionIds: ['staff.view'],
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.name).toBe('Door Host');
            expect(result.data.description).toBe('With padding');
        }
    });

    test('rejects an empty role name', () => {
        const result = roleFormSchema.safeParse({
            name: ' ',
            description: '',
            permissionIds: ['staff.view'],
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('Role name is required');
        }
    });

    test('rejects a name longer than 50 characters', () => {
        const result = roleFormSchema.safeParse({
            name: 'A'.repeat(51),
            description: '',
            permissionIds: ['staff.view'],
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toContain('50 characters');
        }
    });

    test('rejects names with disallowed characters', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host!',
            description: '',
            permissionIds: ['staff.view'],
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toContain('only contain');
        }
    });

    test('allows the documented special characters', () => {
        const result = roleFormSchema.safeParse({
            name: "Head & Lead (2nd)-_floor",
            description: '',
            permissionIds: ['staff.view'],
        });

        expect(result.success).toBe(true);
    });

    test('rejects an empty permission set', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host',
            description: '',
            permissionIds: [],
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('Select at least one permission');
        }
    });

    test('rejects a description longer than 200 characters', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host',
            description: 'D'.repeat(201),
            permissionIds: ['staff.view'],
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toContain('200 characters');
        }
    });

    test('defaults a missing description to an empty string', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host',
            permissionIds: ['staff.view'],
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.description).toBe('');
        }
    });

    test('accepts a 50-character name and a 200-character description (boundary pass)', () => {
        const result = roleFormSchema.safeParse({
            name: 'A'.repeat(50),
            description: 'D'.repeat(200),
            permissionIds: ['staff.view'],
        });

        expect(result.success).toBe(true);
    });

    test('rejects HTML and scripting metacharacters in names', () => {
        for (const name of ['<script>', 'a;b', 'a"b', 'a`b', 'a/b', 'a>b']) {
            const result = roleFormSchema.safeParse({
                name,
                description: '',
                permissionIds: ['staff.view'],
            });

            expect(result.success).toBe(false);
        }
    });

    test('rejects accented and emoji characters in names (ASCII-only pattern)', () => {
        for (const name of ['Café', 'Door 🚪', 'José']) {
            const result = roleFormSchema.safeParse({
                name,
                description: '',
                permissionIds: ['staff.view'],
            });

            expect(result.success).toBe(false);
        }
    });
});