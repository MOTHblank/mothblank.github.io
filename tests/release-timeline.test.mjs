import assert from 'node:assert/strict';
import test from 'node:test';
import { collectReleases } from '../scripts/update-release-timeline.mjs';

const project = (slug, name = slug) => ({ name, repository_url: `https://github.com/MOTHblank/${slug}` });
const release = (slug, id, fields = {}) => ({
    id, draft: false, prerelease: false, tag_name: `v${id}`, published_at: `2026-12-12T12:${String(id).padStart(2, '0')}:00Z`,
    html_url: `https://github.com/MOTHblank/${slug}/releases/tag/v${id}`, ...fields,
});
function mockGitHub(routes) {
    const seen = [];
    const request = async (url, options) => {
        assert.equal(url.origin, 'https://api.github.com');
        assert.equal(options.headers.Authorization, undefined);
        seen.push(url.pathname);
        const value = routes[url.pathname];
        return { status: value?.status ?? (value === undefined ? 404 : 200), ok: value !== undefined && !value?.status, json: () => value };
    };
    return { request, seen };
}

test('returns recent public stable releases, limits noisy projects, and ignores private projects', async () => {
    const { request, seen } = mockGitHub({
        '/repos/MOTHblank/First': { private: false, full_name: 'MOTHblank/First' },
        '/repos/MOTHblank/First/releases': [
            release('First', 1), release('First', 2), release('First', 3), release('First', 5),
            release('First', 6), release('First', 7, { draft: true }), release('First', 8, { prerelease: true }),
            release('First', 9, { html_url: 'https://example.org/download' }), release('First', 10, { published_at: null }),
        ],
        '/repos/MOTHblank/Second': { private: false, full_name: 'MOTHblank/Second' },
        '/repos/MOTHblank/Second/releases': [release('Second', 4, { name: 'Readable release title', body: 'not republished' })],
        '/repos/MOTHblank/Private': { private: true, full_name: 'MOTHblank/Private' },
    });
    const rows = await collectReleases([project('First'), project('Second'), project('Private'), project('Unavailable'), project('first'), { repository_url: 'https://somewhere.invalid/MOTHblank/Third' }], request);
    assert.deepEqual(rows.map(({ title, project: name }) => [title, name]), [['v6', 'First'], ['v5', 'First'], ['v4', 'Second'], ['v3', 'First'], ['v2', 'First']]);
    assert.equal(rows[2].date, '2026-12-12T12:04:00.000Z');
    assert.equal(rows[2].name, 'Readable release title');
    assert.equal(rows[0].name, 'v6');
    assert.ok(!('body' in rows[2]));
    assert.ok(!seen.includes('/repos/MOTHblank/Private/releases'));
    assert.ok(!seen.includes('/repos/MOTHblank/first'));
});

test('fails the refresh instead of silently replacing good data on a transient API error', async () => {
    const { request } = mockGitHub({
        '/repos/MOTHblank/First': { private: false, full_name: 'MOTHblank/First' },
        '/repos/MOTHblank/First/releases': { status: 503 },
    });
    await assert.rejects(collectReleases([project('First')], request), /503/);
});
