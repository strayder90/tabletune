import {CHAIR_SURFACE, getTableSeats, seatBounds} from '@modules/floorEditor/utils/tableUtils';
import type {Table} from '@/types/firestore';

interface SeatPicture {
    /** For `background-image`. */
    image: string;
    /** Measured from the origin of the table. */
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Most tables of a floor look alike, so there are only a few of them. */
const pictures = new Map<string, SeatPicture>();

/** A rectangle with a radius for each corner, starting at the top left. */
function outline(width: number, height: number, inset: number, radii: number[]): string {
    const [topLeft, topRight, bottomRight, bottomLeft] = radii.map((radius) => Math.max(0, Math.min(radius, width / 2, height / 2) - inset)) as [number, number, number, number];
    const right = width - inset;
    const bottom = height - inset;
    const corner = (radius: number, x: number, y: number) => `A${radius} ${radius} 0 0 1 ${x} ${y}`;

    return `M${inset + topLeft} ${inset}H${right - topRight}${corner(topRight, right, inset + topRight)}V${bottom - bottomRight}${corner(bottomRight, right - bottomRight, bottom)}`
        + `H${inset + bottomLeft}${corner(bottomLeft, inset, bottom - bottomLeft)}V${inset + topLeft}${corner(topLeft, inset + topLeft, inset)}Z`;
}

/** All seats of a table in one picture. A large floor has hundreds of chairs, and an element for each of them is slow on a phone. */
export function getSeatPicture({shape, capacity}: Pick<Table, 'shape' | 'capacity'>, width: number, height: number): SeatPicture | null {
    const key = [shape, capacity, width, height].join();
    const known = pictures.get(key);

    if (known) return known;

    const seats = getTableSeats({shape, capacity}, width, height);

    if (!seats.length) return null;

    const {x, y, width: pictureWidth, height: pictureHeight} = seatBounds(seats);
    const drawn = seats.map((seat) => {
        const radii = Array.isArray(seat.cornerRadius) ? seat.cornerRadius : Array<number>(4).fill(seat.cornerRadius);

        return `<path transform="translate(${seat.x} ${seat.y}) rotate(${seat.rotation}) translate(${-seat.offsetX} ${-seat.offsetY})" `
            + `d="${outline(seat.width, seat.height, seat.strokeWidth / 2, radii)}" fill="${seat.fill ?? 'url(#chair)'}" stroke="${seat.stroke}" stroke-width="${seat.strokeWidth}"/>`;
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${pictureWidth} ${pictureHeight}"><defs><linearGradient id="chair" x2="0" y2="1">`
        + `<stop stop-color="${CHAIR_SURFACE.top}"/><stop offset=".18" stop-color="${CHAIR_SURFACE.middle}"/><stop offset="1" stop-color="${CHAIR_SURFACE.bottom}"/>`
        + `</linearGradient></defs>${drawn.join('')}</svg>`;
    const picture = {image: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, x, y, width: pictureWidth, height: pictureHeight};

    pictures.set(key, picture);

    return picture;
}
