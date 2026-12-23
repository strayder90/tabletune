/** Offers a generated file to the user. Letters of any alphabet stay in the name. */
export function downloadFile(content: Blob, name: string, extension: string): void {
    const url = URL.createObjectURL(content);
    const link = document.createElement('a');

    link.href = url;
    link.download = `${name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'floor-plan'}.${extension}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
}
