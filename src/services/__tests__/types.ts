import type {vi} from 'vitest';

export interface MockedFirestoreModule {
    docMock: ReturnType<typeof vi.fn>;
    getDocMock: ReturnType<typeof vi.fn>;
    getDocsMock: ReturnType<typeof vi.fn>;
    setDocMock: ReturnType<typeof vi.fn>;
    addDocMock: ReturnType<typeof vi.fn>;
    updateDocMock: ReturnType<typeof vi.fn>;
    deleteDocMock: ReturnType<typeof vi.fn>;
    collectionMock: ReturnType<typeof vi.fn>;
    queryMock: ReturnType<typeof vi.fn>;
    whereMock: ReturnType<typeof vi.fn>;
    limitMock?: ReturnType<typeof vi.fn>;
    orderByMock: ReturnType<typeof vi.fn>;
    serverTimestampMock: ReturnType<typeof vi.fn>;
    writeBatchMock: ReturnType<typeof vi.fn>;
    arrayUnionMock?: ReturnType<typeof vi.fn>;
}

export interface MockedFirebaseInstance {
    dbMock: {kind: string};
}

export interface MockedBatch {
    set: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    commit: ReturnType<typeof vi.fn>;
}

export interface MockedTransaction {
    get: ReturnType<typeof vi.fn>;
    set: ReturnType<typeof vi.fn>;
}
