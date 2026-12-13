# mothblank.github.io

## Search discovery and project pages

The bilingual portfolio uses Jekyll page metadata, application data in `_data/apps.json`, and project data in `_data/projects.json`.

- `sitemap.xml` is generated from all language-marked pages (including project details and policy pages); `robots.txt` links to it.
- The default layout emits `MobileApplication` JSON-LD only for Android overview pages, with verified Google Play links when a listing exists. Do not add ratings, offers, download statistics, or release availability without evidence.
- Curated project cards point to bilingual detail pages under `/projects/` and `/pt-BR/projects/`. When adding a new project, add the two small front-matter pages as well as its data record.

## Real media assets

Project screenshots are intentionally absent until an actual product capture is available. Put optimized screenshots under `assets/screenshots/` (WebP or AVIF), then set the corresponding `screenshot` field in `_data/projects.json`:

```json
"screenshot": {
  "src": "/assets/screenshots/project-name.webp",
  "width": 1280,
  "height": 720,
  "alt": {
    "en": "Actual screen showing ...",
    "pt-BR": "Tela real mostrando ..."
  }
}
```

For Android product pages, add a `screenshots` array in `_data/apps.json` using the same structure; the gallery renders only when authentic images are provided. All screenshots load lazily and include explicit dimensions.

For a product-specific social card, create a **PNG or JPEG** with real app imagery (ideally 1200×630) and set `social_image` on the corresponding app record. Avoid naming an external social asset unless it exists at the exact committed path. The layout uses `/home.png` as fallback until then. Do not use decorative or fabricated UI images as though they were screenshots. The `social_image` entry is shared by both languages; use a language-neutral visual or specify page-level `social_image` for localized versions.

## Release timeline

The English and Brazilian Portuguese timeline pages render static HTML from
`_data/releases.json` and `_data/timeline_updates.json`. Visitors do not call GitHub's API.
Each project gets one latest card, with earlier entries in a collapsible history.
Add a bilingual headline, summary, and optional highlights in `_data/release_notes.json`
under the GitHub release ID. The generator leaves this file untouched. New releases
without editorial notes display their GitHub release title and an original notes link.

- Run `node scripts/update-release-timeline.mjs` (Node 22+) to refresh the GitHub
  snapshot. It reads only public, stable releases from repositories in the project
  catalog, up to four per project. It needs no token. A temporary API failure aborts
  the update rather than overwriting the saved data with partial results.
- The weekly **Refresh release timeline** workflow generates the same JSON as an
  artifact for review. Commit that snapshot (or run the command and commit its
  output) to update the published site. The workflow does not push or deploy.
- To add a curated milestone, add an object to `_data/timeline_updates.json` with
  `"kind": "update"` (or `"contribution"` for work in another project), `project`, `date` (`YYYY-MM-DD`), an HTTPS `url` to the public
  announcement, and `title` and `summary` objects with both `en` and `pt-BR` keys.

Run `node --test tests/*.test.mjs` for search and timeline regression checks.
