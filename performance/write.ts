import {getFirestore, type DocumentReference, type Firestore, type SetOptions} from 'firebase-admin/firestore';

/** Writes many documents. Several batches travel at once, because the emulator answers each of them slowly. */
export async function writeAll(
    count: number, toDocument: (index: number) => [DocumentReference, FirebaseFirestore.DocumentData], db: Firestore = getFirestore(), options: SetOptions = {}
): Promise<void> {
    const size = 400;
    let next = 0;
    const work = async () => {
        while (next < count) {
            const start = next;
            const batch = db.batch();

            next += size;
            for (let i = start; i < Math.min(start + size, count); i++) batch.set(...toDocument(i), options);
            await batch.commit();
        }
    };

    await Promise.all(Array.from({length: 6}, work));
}
