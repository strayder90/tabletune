import type Konva from 'konva';

import type {FloorLevelLayout} from '@/types/firestore';
import {buildImagePdf, type PdfImage} from '@/utils/imagePdf';
import {FirestoreServiceError} from '@/services/errors';

/** Chairs of a table against the wall reach past the edge of the room. */
const MARGIN = 20;
/** Browsers on phones refuse larger canvases. */
const MAX_IMAGE_SIDE = 4096;
const MAX_IMAGE_SCALE = 3;

/** A4 in points, and the detail it is printed with. */
const A4 = {short: 595, long: 842};
const PDF_PIXELS_PER_POINT = 3;
const PDF_BORDER = 28;
const PDF_TITLE_HEIGHT = 34;

export interface FloorPicture {
    title: string;
    stage: Konva.Stage;
    layout: Pick<FloorLevelLayout, 'canvasWidth' | 'canvasHeight' | 'backgroundColor'>;
}

export function imageScale(width: number, height: number): number {
    return Math.min(MAX_IMAGE_SCALE, MAX_IMAGE_SIDE / Math.max(width + MARGIN * 2, height + MARGIN * 2));
}

/** Where the floor goes on an A4 page: turned to suit the room, as large as fits, centred under the title. */
export function pdfPlacement(roomWidth: number, roomHeight: number) {
    const width = roomWidth + MARGIN * 2;
    const height = roomHeight + MARGIN * 2;
    const [pageWidth, pageHeight] = width > height ? [A4.long, A4.short] : [A4.short, A4.long];
    const top = PDF_BORDER + PDF_TITLE_HEIGHT;
    const scale = Math.min((pageWidth - PDF_BORDER * 2) / width, (pageHeight - top - PDF_BORDER) / height);

    return {pageWidth, pageHeight, scale, x: (pageWidth - width * scale) / 2, y: top + (pageHeight - top - PDF_BORDER - height * scale) / 2};
}

function drawFloor({stage, layout}: FloorPicture, pixelRatio: number): HTMLCanvasElement {
    const width = layout.canvasWidth + MARGIN * 2;
    const height = layout.canvasHeight + MARGIN * 2;
    const canvas = document.createElement('canvas');

    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    const context = canvas.getContext('2d')!;

    context.fillStyle = layout.backgroundColor;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(stage.toCanvas({x: -MARGIN, y: -MARGIN, width, height, pixelRatio}), 0, 0, canvas.width, canvas.height);

    return canvas;
}

function toBlob(canvas: HTMLCanvasElement, type: 'image/png' | 'image/jpeg'): Promise<Blob> {
    return new Promise((resolve, reject) => canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new FirestoreServiceError('floor/image-failed', 'The browser made no picture.')), type, 0.92));
}

export function floorPng(picture: FloorPicture): Promise<Blob> {
    return toBlob(drawFloor(picture, imageScale(picture.layout.canvasWidth, picture.layout.canvasHeight)), 'image/png');
}

async function pdfPage(picture: FloorPicture): Promise<PdfImage> {
    const {pageWidth, pageHeight, scale, x, y} = pdfPlacement(picture.layout.canvasWidth, picture.layout.canvasHeight);
    const canvas = document.createElement('canvas');

    canvas.width = pageWidth * PDF_PIXELS_PER_POINT;
    canvas.height = pageHeight * PDF_PIXELS_PER_POINT;
    const context = canvas.getContext('2d')!;

    context.scale(PDF_PIXELS_PER_POINT, PDF_PIXELS_PER_POINT);
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, pageWidth, pageHeight);
    context.fillStyle = '#111827';
    context.font = 'bold 18px Roboto, Arial, sans-serif';
    context.textBaseline = 'top';
    context.fillText(picture.title, PDF_BORDER, PDF_BORDER, pageWidth - PDF_BORDER * 2);
    const floor = drawFloor(picture, scale * PDF_PIXELS_PER_POINT);

    context.drawImage(floor, x, y, floor.width / PDF_PIXELS_PER_POINT, floor.height / PDF_PIXELS_PER_POINT);
    const jpeg = new Uint8Array(await (await toBlob(canvas, 'image/jpeg')).arrayBuffer());

    return {jpeg, width: canvas.width, height: canvas.height, pageWidth, pageHeight};
}

export async function floorPdf(pictures: FloorPicture[]): Promise<Blob> {
    const pages: PdfImage[] = [];

    // One page at a time, because each needs a large canvas.
    for (const picture of pictures) pages.push(await pdfPage(picture));

    return new Blob([buildImagePdf(pages)], {type: 'application/pdf'});
}
