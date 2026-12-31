import {createHash} from 'node:crypto';

import type {EventStatus, ReservationStatus} from '@/types/firestore';

/**
 * What a venue in this part of Europe has in its books. `legacy` has guests called Smith0, Smith1 and so on, all booked by the owner,
 * and it closes every event that is over. All numbers of the phases before 9.1 come from it, so it stays the default and never changes.
 */
type FixtureProfile = 'legacy' | 'realistic';

export function chooseProfile(name = process.env.PERF_FIXTURE_PROFILE || 'legacy'): FixtureProfile {
    if (name !== 'legacy' && name !== 'realistic') throw new Error(`PERF_FIXTURE_PROFILE is legacy or realistic, not ${name}`);

    return name;
}

const FIRST_NAMES = ['Amina', 'Anđela', 'Ante', 'Benjamin', 'Branka', 'Čedomir', 'Charlotte', 'Damir', 'Đorđe', 'Dženana', 'Edin', 'Elisabeth', 'Emir', 'Franziska',
    'George', 'Goran', 'Günther', 'Haris', 'Harriet', 'Iva', 'Jasmina', 'Jelena', 'Jürgen', 'Katarina', 'Lejla', 'Luka', 'Marijana', 'Marko', 'Matthias', 'Mirza',
    'Nataša', 'Nikola', 'Oliver', 'Petra', 'Selma', 'Sophie', 'Stefan', 'Šejla', 'Theodor', 'Tomislav', 'Ursula', 'Vedran', 'Vuk', 'William', 'Zlatko', 'Željka', 'Žarko'];
const LAST_NAMES = ['Ahmetović', 'Babić', 'Bauer', 'Begić', 'Bennett', 'Božić', 'Brückner', 'Čaušević', 'Clarke', 'Delić', 'Dragović', 'Džafić', 'Đurić', 'Edwards',
    'Filipović', 'Fischer', 'Grgić', 'Hadžihasanović', 'Harrison', 'Hodžić', 'Horvat', 'Ibrahimović', 'Ivanišević', 'Jovanović', 'Jurić', 'Karađorđević', 'Kovačević', 'Krüger',
    'Lindqvist', 'Lukić', 'Marić', 'Marković', 'Mehmedović', 'Mitchell', 'Müller-Lüdenscheidt', 'Nikolić', 'Novak', 'Omerović', 'Pavlović', 'Perić', 'Petrović', 'Radić',
    'Schäfer', 'Schröder', 'Šarić', 'Spahić', 'Stojanović', 'Thompson', 'Tomić', 'Vuković', 'Weiß', 'Zimmermann', 'Živković'];
const NOTES = ['Window table if possible', 'Alergija na orašaste plodove', 'Birthday, bring the cake after the main course', 'Kommt mit Kinderwagen, bitte einen Tisch mit Platz',
    'Rođendan 🎂', 'Vegetarian × 2', 'Stammgast, trinkt immer den Hauswein', 'Dolazi sa psom', 'Will call again to confirm the number of guests. Prefers the terrace, but only if it does not rain.'];
const EVENTS = ['Sevdah veče', 'Jazz Night', 'Silvester-Gala', 'Večer dalmatinskih pjesama', 'Weinverkostung', 'DJ Night', 'Stand-up na srpskom', 'Acoustic Sunday'];

/** Every guest that a day can show has a name of its own, because both numbers are prime. */
export function guestNameOf(index: number): {firstName: string; lastName: string} {
    return {firstName: FIRST_NAMES[index % FIRST_NAMES.length]!, lastName: LAST_NAMES[index % LAST_NAMES.length]!};
}

/** Finds any of these guests on a page. */
export const ANY_GUEST = LAST_NAMES.join('|');

/** An id like the ones that Firestore makes, and the same one every time. */
export function idOf(organizationId: string, kind: string, index: number): string {
    return createHash('sha256').update(`${organizationId}/${kind}/${index}`).digest('base64').replaceAll(/[+/=]/g, '').slice(0, 20);
}

export function contactOf(index: number): {phoneNumber: string | null; email: string; tags: string[]; notes: string} {
    return {
        phoneNumber: index % 5 < 2 ? null : `${['+387 61', '+385 91', '+381 64', '+43 664', '+44 7700'][index % 5]} ${100_000 + index * 7_919 % 900_000}`,
        email: index % 3 ? '' : `guest${index}@example.test`,
        tags: index % 10 ? [] : ['VIP'],
        notes: index % 12 ? '' : NOTES[index % NOTES.length]!,
    };
}

/** Parties of two and four are the most common ones, and somebody comes with twelve now and then. */
const PARTY_SIZES = [2, 2, 4, 2, 3, 4, 2, 5, 6, 2, 4, 1, 3, 2, 8, 4, 2, 12, 3];
const OVER: ReservationStatus[] = ['completed', 'completed', 'cancelled', 'completed', 'completed', 'no_show', 'completed', 'completed', 'completed', 'completed'];

/** What makes one booking differ from the next. `round` is how many parties had the table before, `days` how many days ago it was. */
export function bookingDetails(index: number, {days, round, isWaiting}: {days: number; round: number; isWaiting: boolean}, takers: readonly string[]) {
    const status: ReservationStatus = days ? OVER[index % OVER.length]! : isWaiting ? 'waiting' : !round ? 'checked_in' : index % 17 === 0 ? 'cancelled' : 'confirmed';

    return {
        status,
        guestsCount: PARTY_SIZES[index % PARTY_SIZES.length]!,
        notes: index % 6 ? '' : NOTES[index % NOTES.length]!,
        reservedBy: takers[index % takers.length]!,
        tag: index % 25 === 7 ? 'Walk-in' as const : null,
        /** Nobody closes a booking that was cancelled or missed with a table on it. */
        keepsTable: !days && !isWaiting && status !== 'cancelled',
    };
}

/** One a week, the last three of them still to come. Most of those that are over stay confirmed: closing them changes nothing for the venue. */
export function eventAt(index: number, count: number, venues: number): {name: string; weeksAgo: number; status: EventStatus; venue: number} {
    const isNext = index === 0;
    const isLater = index > count - 3 && count > 6;

    return {
        name: isNext ? 'Night 0' : `${EVENTS[index % EVENTS.length]} ${index}`,
        weeksAgo: isLater ? index - count : index,
        status: isNext ? 'confirmed' : isLater ? index % 2 ? 'draft' : 'confirmed' : index % 9 === 4 ? 'cancelled' : index % 5 === 2 ? 'completed' : 'confirmed',
        venue: isNext ? 0 : index % venues,
    };
}
