import {describe, expect, test} from 'vitest';

import {DEFAULT_ROLE_FORM_VALUES, roleFormSchema} from '@/modules/permissions/forms/roleFormSchema';

const VALID_CRUD = {reservations: 7}; // READ|CREATE|UPDATE

describe('roleFormSchema', () => {
    test('defaults to empty name, description, and no permissions or capabilities', () => {
        expect(DEFAULT_ROLE_FORM_VALUES).toEqual({
            name: '',
            description: '',
            permissions: {},
            capabilities: {},
        });
    });

    test('accepts a valid role with CRUD masks and capability flags', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host',
            description: 'Manages the door list',
            permissions: {reservations: 7, staff: 1},
            capabilities: {'dashboard.view': true, 'roles.manage': false},
        });

        expect(result.success).toBe(true);
    });

    test('trims name and description on parse', () => {
        const result = roleFormSchema.safeParse({
            name: '  Door Host  ',
            description: '  With padding  ',
            permissions: VALID_CRUD,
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
            permissions: VALID_CRUD,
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
            permissions: VALID_CRUD,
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
            permissions: VALID_CRUD,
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
            permissions: VALID_CRUD,
        });

        expect(result.success).toBe(true);
    });

    test('rejects a mask below 0 or above 15', () => {
        const negative = roleFormSchema.safeParse({name: 'X', description: '', permissions: {reservations: -1}});
        const tooBig = roleFormSchema.safeParse({name: 'X', description: '', permissions: {reservations: 16}});

        expect(negative.success).toBe(false);
        expect(tooBig.success).toBe(false);
    });

    test('rejects non-integer masks', () => {
        const result = roleFormSchema.safeParse({name: 'X', description: '', permissions: {reservations: 7.5}});

        expect(result.success).toBe(false);
    });

    test('rejects non-boolean capability values', () => {
        const result = roleFormSchema.safeParse({name: 'X', description: '', permissions: VALID_CRUD, capabilities: {'dashboard.view': 'yes'}});

        expect(result.success).toBe(false);
    });

    test('rejects an empty permission set (no CRUD and no capabilities)', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host',
            description: '',
            permissions: {},
            capabilities: {},
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toBe('Select at least one permission');
        }
    });

    test('accepts a role with only capability flags (no CRUD masks)', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host',
            description: '',
            permissions: {},
            capabilities: {'dashboard.view': true},
        });

        expect(result.success).toBe(true);
    });

    test('rejects a description longer than 200 characters', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host',
            description: 'D'.repeat(201),
            permissions: VALID_CRUD,
        });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message).toContain('200 characters');
        }
    });

    test('defaults a missing description to an empty string', () => {
        const result = roleFormSchema.safeParse({
            name: 'Door Host',
            permissions: VALID_CRUD,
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
            permissions: VALID_CRUD,
        });

        expect(result.success).toBe(true);
    });

    test('rejects HTML and scripting metacharacters in names', () => {
        for (const name of ['<script>', 'a;b', 'a"b', 'a`b', 'a/b', 'a>b']) {
            const result = roleFormSchema.safeParse({
                name,
                description: '',
                permissions: VALID_CRUD,
            });

            expect(result.success).toBe(false);
        }
    });

    test('rejects accented and emoji characters in names (ASCII-only pattern)', () => {
        for (const name of ['Café', 'Door 🚪', 'José']) {
            const result = roleFormSchema.safeParse({
                name,
                description: '',
                permissions: VALID_CRUD,
            });

            expect(result.success).toBe(false);
        }
    });
});