import {describe, expect, test} from 'vitest';

import {buildImagePdf} from '@/utils/imagePdf';

const decode = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes);

describe('image PDF', () => {
    test('gives every image its own page and points the reference table at each object', () => {
        const jpeg = new Uint8Array([0xff, 0xd8, 0x00, 0x80, 0xff, 0xd9]);
        const page = {jpeg, width: 200, height: 100, pageWidth: 842, pageHeight: 595};
        const text = decode(buildImagePdf([page, {...page, pageWidth: 595, pageHeight: 842}]));
        const offsets = [...text.matchAll(/^(\d{10}) 00000 n/gm)].map(([, offset]) => Number(offset));

        expect(text).toContain('/Count 2 /Kids [3 0 R 6 0 R]');
        expect(text).toContain('/MediaBox [0 0 842 595]');
        expect(text).toContain('/MediaBox [0 0 595 842]');
        expect(text.split(decode(jpeg))).toHaveLength(3);
        // A reader finds objects only through these byte positions.
        expect(offsets).toHaveLength(8);
        offsets.forEach((offset, index) => expect(text.slice(offset)).toMatch(new RegExp(`^${index + 1} 0 obj`)));
        expect(text.slice(Number(/startxref\n(\d+)/.exec(text)![1]))).toMatch(/^xref/);
    });
});
