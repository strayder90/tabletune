import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {test} from 'node:test';

import {ESLint} from 'eslint';

import {KNOWN_FEATURES} from '../../../eslint.boundaries.mjs';

const eslint = new ESLint();

/** What lint says about the borders when `file` holds this line. */
async function check(file, line) {
    const [{messages}] = await eslint.lintText(`${line}\n`, {filePath: file});

    return messages.filter(({ruleId}) => /restricted/.test(ruleId ?? '')).map(({ruleId}) => ruleId);
}

const refused = [
    ['a page reads Firestore itself', 'src/modules/staff/pages/New.tsx', "import {collection} from 'firebase/firestore';"],
    ['a hook reaches for the database', 'src/hooks/new.hooks.ts', "import {db} from '@/firebase/firebase';"],
    ['a helper knows a feature', 'src/utils/new.ts', "import {useDrawer} from '@modules/dashboard/hooks/useDrawer';"],
    ['a helper knows the state', 'src/utils/new.ts', "import {store} from '@redux/store';"],
    ['a service uses a hook', 'src/services/new.ts', "import {userKeys} from '@/hooks/queryKeys';"],
    ['a feature uses another one without a decision', 'src/modules/analytics/pages/New.tsx', "import StaffTable from '@modules/staff/components/StaffTable';"],
    ['the same through a relative path', 'src/modules/analytics/pages/New.tsx', "import StaffTable from '../../staff/components/StaffTable';"],
    ['the older rule about alerts still counts', 'src/modules/staff/pages/New.tsx', "import {Alert} from '@mui/material';"],
];

for (const [name, file, line] of refused) {
    test(`refused: ${name}`, async () => assert.equal((await check(file, line)).length, 1));
}

const allowed = [
    ['a service talks to Firebase', 'src/services/new.ts', "import {collection} from 'firebase/firestore';"],
    ['a feature uses the shared UI', 'src/modules/staff/pages/New.tsx', "import PageHeader from '@modules/app/components/PageHeader';"],
    ['a feature uses what was agreed', 'src/modules/events/pages/New.tsx', "import Can from '@modules/authorization/components/Can';"],
];

for (const [name, file, line] of allowed) {
    test(`allowed: ${name}`, async () => assert.deepEqual(await check(file, line), []));
}

test('every feature has its borders', () => {
    const folders = readdirSync('src/modules', {withFileTypes: true}).filter((entry) => entry.isDirectory() && entry.name !== '__tests__');

    assert.deepEqual(folders.map(({name}) => name).toSorted(), KNOWN_FEATURES.toSorted());
});
