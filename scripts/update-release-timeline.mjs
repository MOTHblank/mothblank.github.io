import { readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryUrl = /^https:\/\/github\.com\/MOTHblank\/([\w.-]+)\/?$/i;
const pageSize = 30;
const perProject = 4;
const maxEntries = 24;

async function getJson(path, request) {
    const response = await request(new URL(path, 'https://api.github.com'), {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'MOTHblank-portfolio-timeline' },
        signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GitHub returned ${response.status} for ${path}`);
    return response.json();
}

export async function collectReleases(projects, request = fetch) {
    const entries = [];
    const used = new Set();
    for (const project of projects) {
        const slug = repositoryUrl.exec(project.repository_url)?.[1];
        if (!slug || used.has(slug.toLowerCase())) continue;
        used.add(slug.toLowerCase());

        // No token is supplied: a private or deleted repository is not a source.
        const path = `/repos/MOTHblank/${encodeURIComponent(slug)}`;
        const repo = await getJson(path, request);
        if (repo?.private !== false || repo.full_name?.toLowerCase() !== `mothblank/${slug.toLowerCase()}`) continue;
        const releases = await getJson(`${path}/releases?per_page=${pageSize}`, request);
        if (!releases) continue;
        if (!Array.isArray(releases)) throw new Error(`Invalid release response for ${slug}`);

        const safePrefix = `https://github.com/${repo.full_name}/releases/tag/`.toLowerCase();
        entries.push(...releases
            .filter((release) => release.draft === false && release.prerelease === false &&
                typeof release.tag_name === 'string' && release.tag_name.length > 0 &&
                /^\d{4}-\d{2}-\d{2}T/.test(release.published_at) && Number.isFinite(Date.parse(release.published_at)) &&
                typeof release.html_url === 'string' && release.html_url.toLowerCase().startsWith(safePrefix))
            .map((release) => ({
                kind: 'release',
                id: String(release.id),
                project: project.name,
                title: release.tag_name,
                name: typeof release.name === 'string' && release.name.trim() ? release.name.trim() : release.tag_name,
                date: new Date(release.published_at).toISOString(),
                url: release.html_url,
            }))
            .sort(newestFirst)
            .slice(0, perProject));
    }
    return entries.sort(newestFirst).slice(0, maxEntries);
}

function newestFirst(a, b) {
    return b.date.localeCompare(a.date) || Number(b.id) - Number(a.id);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const { projects } = JSON.parse(await readFile(resolve(root, '_data/projects.json'), 'utf8'));
    const entries = await collectReleases(projects);
    const destination = resolve(root, '_data/releases.json');
    const temporary = destination + '.tmp';
    await writeFile(temporary, JSON.stringify(entries, null, 2) + '\n');
    await rename(temporary, destination);
    console.log(`Captured ${entries.length} published GitHub releases.`);
}
