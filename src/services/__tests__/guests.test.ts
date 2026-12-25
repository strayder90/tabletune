import {beforeEach, describe, expect, test, vi} from 'vitest';

import {
    getGuest,
    getGuestsByIds,
    getGuestsByOrganization,
    getGuestByPhone,
    createGuest,
    findOrCreateGuest,
    updateGuest,
    deleteGuest,
} from '@/services/guests';
import {FirestoreServiceError} from '@/services/errors';
import type {GuestTag} from '@/types/firestore';
import type {MockedFirestoreModule, MockedFirebaseInstance} from '@/services/__tests__/types';

const firestoreModuleMocks: MockedFirestoreModule = vi.hoisted(
    (): MockedFirestoreModule => ({
        docMock: vi.fn(),
        getDocMock: vi.fn(),
        getDocsMock: vi.fn(),
        setDocMock: vi.fn(),
        addDocMock: vi.fn(),
        updateDocMock: vi.fn(),
        deleteDocMock: vi.fn(),
        collectionMock: vi.fn(),
        queryMock: vi.fn(),
        whereMock: vi.fn(),
        orderByMock: vi.fn(),
        serverTimestampMock: vi.fn(),
        writeBatchMock: vi.fn(),
    })
);

const firebaseInstanceMocks: MockedFirebaseInstance = vi.hoisted(
    (): MockedFirebaseInstance => ({
        dbMock: {kind: 'db'},
    })
);

vi.mock('firebase/firestore', () => ({
    doc: firestoreModuleMocks.docMock,
    documentId: () => '__name__',
    getDoc: firestoreModuleMocks.getDocMock,
    getDocsFromServer: firestoreModuleMocks.getDocsMock,
    setDoc: firestoreModuleMocks.setDocMock,
    addDoc: firestoreModuleMocks.addDocMock,
    updateDoc: firestoreModuleMocks.updateDocMock,
    deleteDoc: firestoreModuleMocks.deleteDocMock,
    collection: firestoreModuleMocks.collectionMock,
    query: firestoreModuleMocks.queryMock,
    where: firestoreModuleMocks.whereMock,
    orderBy: firestoreModuleMocks.orderByMock,
    serverTimestamp: firestoreModuleMocks.serverTimestampMock,
    writeBatch: firestoreModuleMocks.writeBatchMock,
}));

vi.mock('@/firebase/firebase', () => ({
    db: firebaseInstanceMocks.dbMock,
}));

describe('guests service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    const guestId = 'guest-1';
    const orgId = 'org-1';
    const docRef = {kind: 'doc-ref'};

    test('getGuestsByIds asks for 30 guests at a time within the organization and joins the answers', async () => {
        const ids = Array.from({length: 31}, (_, index) => `g${index}`);
        firestoreModuleMocks.getDocsMock
            .mockResolvedValueOnce({docs: [{id: 'g0', data: () => ({firstName: 'Ada'})}]})
            .mockResolvedValueOnce({docs: [{id: 'g30', data: () => ({firstName: 'Bo'})}]});

        await expect(getGuestsByIds(orgId, ids)).resolves.toMatchObject([{id: 'g0'}, {id: 'g30'}]);

        const asked = firestoreModuleMocks.whereMock.mock.calls;
        expect(asked.filter(([field]) => field === '__name__').map(([, , values]) => values.length)).toEqual([30, 1]);
        expect(asked.filter(([field, , value]) => field === 'organizationId' && value === orgId)).toHaveLength(2);
    });

    test('getGuestsByIds still finds the other guests when one of them was deleted', async () => {
        firestoreModuleMocks.getDocsMock.mockRejectedValueOnce({code: 'permission-denied', message: 'Null value error.'});
        firestoreModuleMocks.docMock.mockImplementation((_db, _collection, id) => ({id}));
        firestoreModuleMocks.getDocMock.mockImplementation(async ({id}: {id: string}) => (
            {id, exists: () => id === 'here', data: () => ({firstName: 'Ada'})}));

        await expect(getGuestsByIds(orgId, ['gone', 'here'])).resolves.toMatchObject([{id: 'here', firstName: 'Ada'}]);
    });

    describe('getGuest', () => {
        test('returns guest data when document exists', async () => {
            const guestData = {
                organizationId: orgId,
                firstName: 'John',
                lastName: 'Doe',
                phoneNumber: '+1234567890',
                email: 'john@example.com',
                notes: 'VIP guest',
                tags: ['VIP'],
                createdAt: '18/06/2026',
                updatedAt: '18/06/2026',
            };

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: guestId,
                exists: () => true,
                data: () => guestData,
            });

            const result = await getGuest(guestId);

            expect(result).toEqual({id: guestId, ...guestData});
        });

        test('returns null when document does not exist', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockResolvedValue({
                id: guestId,
                exists: () => false,
                data: () => undefined,
            });

            const result = await getGuest(guestId);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.getDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'Missing permissions.',
            });

            await expect(getGuest(guestId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getGuestsByOrganization', () => {
        test('returns guests for the organization', async () => {
            const guests = [
                {id: 'g1', firstName: 'John', lastName: 'Doe', phoneNumber: '+111', organizationId: orgId},
                {id: 'g2', firstName: 'Jane', lastName: 'Smith', phoneNumber: '+222', organizationId: orgId},
            ];

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: guests.map((g) => ({
                    id: g.id,
                    data: () => ({
                        firstName: g.firstName,
                        lastName: g.lastName,
                        phoneNumber: g.phoneNumber,
                        organizationId: g.organizationId,
                    }),
                })),
            });

            const result = await getGuestsByOrganization(orgId);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe('g1');
            expect(result[1].id).toBe('g2');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
        });

        test('returns empty array when no guests exist', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: []});

            const result = await getGuestsByOrganization(orgId);

            expect(result).toEqual([]);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/unavailable',
                message: 'Service unavailable.',
            });

            await expect(getGuestsByOrganization(orgId)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('getGuestByPhone', () => {
        const phoneNumber = '+1234567890';

        test('returns guest when phone matches', async () => {
            const guestData = {
                organizationId: orgId,
                firstName: 'John',
                lastName: 'Doe',
                phoneNumber,
                email: 'john@example.com',
            };

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                docs: [
                    {
                        id: guestId,
                        data: () => guestData,
                    },
                ],
            });

            const result = await getGuestByPhone(orgId, phoneNumber);

            expect(result).toEqual({id: guestId, ...guestData});
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledTimes(2);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('organizationId', '==', orgId);
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('phoneNumber', '==', phoneNumber);
        });

        test('returns null when no guest matches the phone', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({docs: [], empty: true});

            const result = await getGuestByPhone(orgId, phoneNumber);

            expect(result).toBeNull();
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.whereMock.mockReturnValue({kind: 'where-constraint'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(getGuestByPhone(orgId, phoneNumber)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('createGuest', () => {
        test('creates guest with auto-generated ID and server timestamps', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                firstName: 'John',
                lastName: 'Doe',
                phoneNumber: '+1234567890',
                email: 'john@example.com',
                notes: 'Some notes',
                tags: ['VIP'] as GuestTag[],
            };
            const newDocRef = {id: 'new-guest-1', kind: 'doc-ref'};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue(newDocRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createGuest(inputData);

            expect(result).toBe('new-guest-1');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('creates guest with only required fields', async () => {
            const timestampToken = Symbol('server-timestamp');
            const inputData = {
                organizationId: orgId,
                firstName: 'John',
                lastName: 'Doe',
                phoneNumber: '+1234567890',
            };

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue({id: 'new-guest-2', kind: 'doc-ref'});
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await createGuest(inputData);

            expect(result).toBe('new-guest-2');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockRejectedValue({
                code: 'firestore/aborted',
                message: 'Aborted.',
            });

            await expect(
                createGuest({
                    organizationId: orgId,
                    firstName: 'John',
                    lastName: 'Doe',
                    phoneNumber: '+1234567890',
                })
            ).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('findOrCreateGuest', () => {
        const inputData = {
            organizationId: orgId,
            firstName: 'John',
            lastName: 'Doe',
            phoneNumber: '+1234567890',
        };

        test('returns existing guest ID when phone matches', async () => {
            const existingGuestData = {
                organizationId: orgId,
                firstName: 'Existing',
                lastName: 'Guest',
                phoneNumber: '+1234567890',
            };
            const querySnapshot = {
                empty: false,
                docs: [
                    {
                        id: 'existing-guest-id',
                        data: () => existingGuestData,
                    },
                ],
                forEach: vi.fn(),
            };

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue(querySnapshot);

            const result = await findOrCreateGuest(inputData);

            expect(result).toBe('existing-guest-id');
            expect(firestoreModuleMocks.addDocMock).not.toHaveBeenCalled();
        });

        test('creates a new guest carrying the supplied email', async () => {
            const timestampToken = Symbol('server-timestamp');
            const emptySnapshot = {empty: true, docs: [], forEach: vi.fn()};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue(emptySnapshot);
            firestoreModuleMocks.addDocMock.mockResolvedValue({id: 'new-guest-id', kind: 'doc-ref'});
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await findOrCreateGuest({...inputData, email: 'john@example.com'});

            expect(result).toBe('new-guest-id');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    email: 'john@example.com',
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('creates new guest when phone not found', async () => {
            const timestampToken = Symbol('server-timestamp');
            const emptySnapshot = {empty: true, docs: [], forEach: vi.fn()};

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue(emptySnapshot);
            firestoreModuleMocks.addDocMock.mockResolvedValue({id: 'new-guest-id', kind: 'doc-ref'});
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await findOrCreateGuest(inputData);

            expect(result).toBe('new-guest-id');
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    ...inputData,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('phone match writes a non-empty trimmed email alongside changed names in one update', async () => {
            const existingGuestData = {
                organizationId: orgId,
                firstName: 'Existing',
                lastName: 'Guest',
                phoneNumber: '+1234567890',
                email: 'old@example.com',
            };
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                empty: false,
                docs: [{id: 'existing-guest-id', data: () => existingGuestData}],
                forEach: vi.fn(),
            });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await findOrCreateGuest({...inputData, email: '  new@example.com  '});

            expect(result).toBe('existing-guest-id');
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                firstName: 'John',
                lastName: 'Doe',
                email: 'new@example.com',
                updatedAt: timestampToken,
            });
        });

        test('phone match with unchanged names writes only a changed email', async () => {
            const existingGuestData = {
                organizationId: orgId,
                firstName: 'John',
                lastName: 'Doe',
                phoneNumber: '+1234567890',
                email: 'old@example.com',
            };
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                empty: false,
                docs: [{id: 'existing-guest-id', data: () => existingGuestData}],
                forEach: vi.fn(),
            });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            await findOrCreateGuest({...inputData, email: 'new@example.com'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(1);
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                email: 'new@example.com',
                updatedAt: timestampToken,
            });
        });

        test('phone match writes a changed trimmed phone number', async () => {
            const existingGuestData = {
                organizationId: orgId,
                firstName: 'John',
                lastName: 'Doe',
                phoneNumber: '+1111111111',
                email: 'john@example.com',
            };
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                empty: false,
                docs: [{id: 'existing-guest-id', data: () => existingGuestData}],
                forEach: vi.fn(),
            });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await findOrCreateGuest({...inputData, phoneNumber: '  +1234567890  '});

            expect(result).toBe('existing-guest-id');
            expect(firestoreModuleMocks.whereMock).toHaveBeenCalledWith('phoneNumber', '==', '+1234567890');
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                phoneNumber: '+1234567890',
                updatedAt: timestampToken,
            });
        });

        test.each([
            ['blank', '   '],
            ['undefined', undefined],
        ])('phone match with %s email preserves the stored address', async (_label, email) => {
            const existingGuestData = {
                organizationId: orgId,
                firstName: 'Existing',
                lastName: 'Guest',
                phoneNumber: '+1234567890',
                email: 'stored@example.com',
            };
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue({
                empty: false,
                docs: [{id: 'existing-guest-id', data: () => existingGuestData}],
                forEach: vi.fn(),
            });
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await findOrCreateGuest({...inputData, email});

            expect(result).toBe('existing-guest-id');
            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledTimes(1);
            const [, payload] = firestoreModuleMocks.updateDocMock.mock.calls[0] as [
                typeof docRef,
                Record<string, unknown>,
            ];

            expect(payload).not.toHaveProperty('email');
            expect(payload).toEqual({firstName: 'John', lastName: 'Doe', updatedAt: timestampToken});
        });

        test('creates new guest when phone is empty even if a no-phone guest exists', async () => {
            const timestampToken = Symbol('server-timestamp');
            const existingNoPhoneGuest = {
                organizationId: orgId,
                firstName: 'Existing',
                lastName: 'Guest',
                phoneNumber: null,
            };
            const querySnapshot = {
                empty: false,
                docs: [
                    {
                        id: 'existing-no-phone-guest-id',
                        data: () => existingNoPhoneGuest,
                    },
                ],
                forEach: vi.fn(),
            };

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockResolvedValue(querySnapshot);
            firestoreModuleMocks.addDocMock.mockResolvedValue({id: 'fresh-guest-id', kind: 'doc-ref'});
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await findOrCreateGuest({
                organizationId: orgId,
                firstName: 'New',
                lastName: 'Person',
                phoneNumber: '',
            });

            expect(result).toBe('fresh-guest-id');
            expect(firestoreModuleMocks.getDocsMock).not.toHaveBeenCalled();
            expect(firestoreModuleMocks.updateDocMock).not.toHaveBeenCalled();
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    organizationId: orgId,
                    firstName: 'New',
                    lastName: 'Person',
                    phoneNumber: null,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('creates new guest when phone is whitespace only', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.addDocMock.mockResolvedValue({id: 'fresh-guest-id', kind: 'doc-ref'});
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);

            const result = await findOrCreateGuest({
                organizationId: orgId,
                firstName: 'New',
                lastName: 'Person',
                phoneNumber: '   ',
            });

            expect(result).toBe('fresh-guest-id');
            expect(firestoreModuleMocks.getDocsMock).not.toHaveBeenCalled();
            expect(firestoreModuleMocks.updateDocMock).not.toHaveBeenCalled();
            expect(firestoreModuleMocks.addDocMock).toHaveBeenCalledWith(
                {kind: 'collection'},
                {
                    organizationId: orgId,
                    firstName: 'New',
                    lastName: 'Person',
                    phoneNumber: null,
                    createdAt: timestampToken,
                    updatedAt: timestampToken,
                }
            );
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.collectionMock.mockReturnValue({kind: 'collection'});
            firestoreModuleMocks.queryMock.mockReturnValue({kind: 'query'});
            firestoreModuleMocks.getDocsMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(findOrCreateGuest(inputData)).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('updateGuest', () => {
        test('updates guest with partial data and server timestamp', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateGuest(guestId, {firstName: 'Updated Name'});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                firstName: 'Updated Name',
                updatedAt: timestampToken,
            });
        });

        test('normalizes a blank phone number update to null', async () => {
            const timestampToken = Symbol('server-timestamp');

            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.serverTimestampMock.mockReturnValue(timestampToken);
            firestoreModuleMocks.updateDocMock.mockResolvedValue(undefined);

            await updateGuest(guestId, {phoneNumber: '   '});

            expect(firestoreModuleMocks.updateDocMock).toHaveBeenCalledWith(docRef, {
                phoneNumber: null,
                updatedAt: timestampToken,
            });
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.updateDocMock.mockRejectedValue({
                code: 'firestore/not-found',
                message: 'Not found.',
            });

            await expect(updateGuest(guestId, {firstName: 'Test'})).rejects.toThrow(FirestoreServiceError);
        });
    });

    describe('deleteGuest', () => {
        test('deletes guest document', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockResolvedValue(undefined);

            await deleteGuest(guestId);

            expect(firestoreModuleMocks.deleteDocMock).toHaveBeenCalledWith(docRef);
        });

        test('throws FirestoreServiceError on SDK error', async () => {
            firestoreModuleMocks.docMock.mockReturnValue(docRef);
            firestoreModuleMocks.deleteDocMock.mockRejectedValue({
                code: 'firestore/permission-denied',
                message: 'No permission.',
            });

            await expect(deleteGuest(guestId)).rejects.toThrow(FirestoreServiceError);
        });
    });
});
