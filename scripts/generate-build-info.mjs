import {readFileSync, writeFileSync} from 'fs';
import {execSync} from 'child_process';
import {resolve, dirname} from 'path';
import {fileURLToPath} from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

// A deployment sets the version (scripts/ci/version.mjs). Other builds fall back to package.json.
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf-8'));
const version = process.env.VITE_APP_VERSION || pkg.version;

// Get git info (gracefully handle missing git)
let commit = '';
let branch = '';

try {
    commit = execSync('git rev-parse --short HEAD', {cwd: root, encoding: 'utf-8'}).trim();
} catch {
    commit = 'unknown';
}

try {
    branch = process.env.GITHUB_REF_NAME || execSync('git rev-parse --abbrev-ref HEAD', {cwd: root, encoding: 'utf-8'}).trim();
} catch {
    branch = 'unknown';
}

const now = new Date();
const day = String(now.getDate()).padStart(2, '0');
const month = String(now.getMonth() + 1).padStart(2, '0');
const year = now.getFullYear();
const hours = String(now.getHours()).padStart(2, '0');
const minutes = String(now.getMinutes()).padStart(2, '0');
const buildDate = `${day}/${month}/${year} ${hours}:${minutes}`;

const buildInfo = {
    version,
    commit,
    branch,
    buildDate,
};

const outputPath = resolve(root, 'public', 'build-info.json');
writeFileSync(outputPath, JSON.stringify(buildInfo, null, 2) + '\n');

console.log(`✅ build-info.json generated: v${version} (${commit}) [${branch}]`);
