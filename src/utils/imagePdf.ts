export interface PdfImage {
    jpeg: Uint8Array;
    /** Pixels of the image. */
    width: number;
    height: number;
    /** Points of the page, 72 per inch. The image fills it. */
    pageWidth: number;
    pageHeight: number;
}

/**
 * Builds a PDF with one full-page JPEG per page.
 *
 * PDF readers decode JPEG themselves, so this needs only the document structure and no library.
 */
export function buildImagePdf(pages: PdfImage[]): Uint8Array<ArrayBuffer> {
    const encoder = new TextEncoder();
    const chunks: Uint8Array[] = [];
    const offsets: number[] = [];
    let length = 0;

    function add(part: string | Uint8Array): void {
        const bytes = typeof part === 'string' ? encoder.encode(part) : part;

        chunks.push(bytes);
        length += bytes.length;
    }

    function object(...parts: (string | Uint8Array)[]): void {
        offsets.push(length);
        add(`${offsets.length} 0 obj\n`);
        parts.forEach(add);
        add('\nendobj\n');
    }

    // Objects 1 and 2 are the document, then every page takes three: page, drawing commands and image.
    const pageId = (index: number) => 3 + index * 3;

    add('%PDF-1.4\n');
    object('<< /Type /Catalog /Pages 2 0 R >>');
    object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${pageId(index)} 0 R`).join(' ')}] >>`);

    pages.forEach(({jpeg, width, height, pageWidth, pageHeight}, index) => {
        const id = pageId(index);
        const drawing = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Floor Do Q`;

        object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents ${id + 1} 0 R `,
            `/Resources << /XObject << /Floor ${id + 2} 0 R >> >> >>`);
        object(`<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);
        object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB `,
            `/BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream');
    });

    const table = length;

    add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
    offsets.forEach((offset) => add(`${String(offset).padStart(10, '0')} 00000 n \n`));
    add(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);

    const file = new Uint8Array(length);
    let position = 0;

    for (const chunk of chunks) {
        file.set(chunk, position);
        position += chunk.length;
    }

    return file;
}
