/** @format */

import fs from 'node:fs';
import path from 'node:path';

// The app inlines these images into the theme CSS when it loads a plugin
// (app/src/modules/plugin/main/inlineThemeAssets.ts). Keep the patterns the same, so the
// tarball holds every file the app will look for.
const THEME_URL = /url\(\s*(['"]?)(.*?)\1\s*\)/g;
const NOT_RELATIVE = /^$|^[a-z][a-z\d+.-]*:|^[/\\#]/i;

type ManifestLike = {
  description?: string | { $ref: string };
  icon?: { $ref: string };
  extensions?: Array<{ $ref: string }>;
  presets?: Array<{ $ref: string }>;
  prefabs?: Array<{ $ref: string }>;
  themes?: Array<{ src?: { $ref: string } }>;
  locales?: Array<{ src?: { $ref: string } }>;
  datasets?: Array<{ $ref: string }>;
  files?: Array<{ $ref: string }>;
};

type TileLike = { config?: Record<string, unknown> };

/** Every `$ref` anywhere in a value: a tile's config, a deck's card list, tile state. */
function collectRefs(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(collectRefs);
  if (typeof value !== 'object' || value === null) return [];
  if ('$ref' in value) {
    const ref = (value as { $ref?: unknown }).$ref;
    return typeof ref === 'string' ? [ref] : [];
  }
  return Object.values(value).flatMap(collectRefs);
}

export async function collectAssets(pluginDir: string, manifest: ManifestLike): Promise<string[]> {
  const assets = new Set<string>();

  function normalize(rel: string): string {
    return rel.replace(/\\/g, '/').replace(/^\.\//, '');
  }

  function add(relPath: string): void {
    const normalized = normalize(relPath);
    const fullPath = path.join(pluginDir, normalized);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Missing referenced file: ${normalized}`);
    }
    assets.add(normalized);
  }

  function resolveRef(containingFilePath: string, ref: string): string {
    const containingDir = path.dirname(containingFilePath);
    const absPath = path.resolve(containingDir, ref);
    return normalize(path.relative(pluginDir, absPath));
  }

  // Files referenced by tiles in a preset or prefab, at any depth. A $ref must be nested under
  // an extension config field name: at the root of config it resolves to nothing — the app
  // replaces the whole config object with undefined and the asset silently never enters the
  // tarball. Fail loudly instead.
  function addTileRefs(manifestRel: string, manifestPath: string, tiles: TileLike[] | undefined) {
    for (const tile of tiles ?? []) {
      const config = tile?.config;
      if (config && '$ref' in config) {
        throw new Error(
          `Invalid tile config in ${manifestRel}: a $ref cannot sit at the root of "config". ` +
            `Nest it under the extension's config field, e.g. { "url": { "$ref": "${String(config.$ref)}" } }.`,
        );
      }
    }
    for (const ref of collectRefs(tiles)) {
      add(resolveRef(manifestPath, ref));
    }
  }

  const pluginManifestPath = path.join(pluginDir, 'manifest.json');
  add('manifest.json');

  // A markdown description referenced via $ref must travel in the tarball so the
  // backend extractor can resolve it during finalize. (changelog is sent as a
  // separate API field and does not need to be packaged.)
  if (typeof manifest.description === 'object' && manifest.description?.$ref) {
    add(resolveRef(pluginManifestPath, manifest.description.$ref));
  }

  if (manifest.icon?.$ref) {
    add(resolveRef(pluginManifestPath, manifest.icon.$ref));
  }

  for (const ext of manifest.extensions ?? []) {
    const extManifestRel = resolveRef(pluginManifestPath, ext.$ref);
    add(extManifestRel);

    const extManifestPath = path.join(pluginDir, extManifestRel);
    const extJson = JSON.parse(fs.readFileSync(extManifestPath, 'utf-8')) as Record<
      string,
      unknown
    >;

    const icon = extJson.icon as { $ref?: string } | undefined;
    if (icon?.$ref) add(resolveRef(extManifestPath, icon.$ref));

    const source = extJson.source as { $ref?: string } | undefined;
    if (source?.$ref) {
      const sourceRel = resolveRef(extManifestPath, source.$ref);
      add(sourceRel);

      const sourceDir = path.dirname(path.join(pluginDir, sourceRel));
      if (fs.existsSync(sourceDir)) {
        for (const rel of walkDir(sourceDir)) {
          if (rel.endsWith('.map')) continue;
          const full = path.join(sourceDir, rel);
          add(normalize(path.relative(pluginDir, full)));
        }
      }
    }
  }

  for (const preset of manifest.presets ?? []) {
    const presetManifestRel = resolveRef(pluginManifestPath, preset.$ref);
    add(presetManifestRel);

    const presetManifestPath = path.join(pluginDir, presetManifestRel);
    const presetJson = JSON.parse(fs.readFileSync(presetManifestPath, 'utf-8')) as Record<
      string,
      unknown
    >;

    const presetAssets = presetJson.assets as Array<{ $ref?: string }> | undefined;
    for (const a of presetAssets ?? []) {
      if (a?.$ref) add(resolveRef(presetManifestPath, a.$ref));
    }

    const state = presetJson.state as
      | {
          screens?: Array<{ backgroundPath?: { $ref?: string } }>;
          tiles?: TileLike[];
        }
      | undefined;

    for (const screen of state?.screens ?? []) {
      if (screen?.backgroundPath?.$ref) {
        add(resolveRef(presetManifestPath, screen.backgroundPath.$ref));
      }
    }
    addTileRefs(presetManifestRel, presetManifestPath, state?.tiles);
  }

  for (const prefab of manifest.prefabs ?? []) {
    const prefabManifestRel = resolveRef(pluginManifestPath, prefab.$ref);
    add(prefabManifestRel);

    const prefabManifestPath = path.join(pluginDir, prefabManifestRel);
    const prefabJson = JSON.parse(fs.readFileSync(prefabManifestPath, 'utf-8')) as {
      tiles?: TileLike[];
    };
    addTileRefs(prefabManifestRel, prefabManifestPath, prefabJson.tiles);
  }

  for (const entry of [...(manifest.themes ?? []), ...(manifest.locales ?? [])]) {
    if (entry?.src?.$ref) {
      add(resolveRef(pluginManifestPath, entry.src.$ref));
    }
  }

  // Images a theme names in its CSS (tile borders), relative to the CSS file.
  for (const theme of manifest.themes ?? []) {
    if (!theme?.src?.$ref) continue;
    const cssRel = resolveRef(pluginManifestPath, theme.src.$ref);
    const cssPath = path.join(pluginDir, cssRel);
    for (const [, , url] of fs.readFileSync(cssPath, 'utf-8').matchAll(THEME_URL)) {
      if (!NOT_RELATIVE.test(url)) add(resolveRef(cssPath, url.replace(/[?#].*$/, '')));
    }
  }

  for (const dataset of manifest.datasets ?? []) {
    const datasetManifestRel = resolveRef(pluginManifestPath, dataset.$ref);
    add(datasetManifestRel);

    const datasetManifestPath = path.join(pluginDir, datasetManifestRel);
    const datasetJson = JSON.parse(fs.readFileSync(datasetManifestPath, 'utf-8')) as Record<
      string,
      unknown
    >;

    // Static datasets reference a local records file; dynamic datasets have no extra files
    const source = datasetJson.source as { local?: { $ref?: string } } | undefined;
    if (source?.local?.$ref) {
      add(resolveRef(datasetManifestPath, source.local.$ref));
    }
  }

  // Files no part of this version uses, kept for campaigns made from an older version
  for (const file of manifest.files ?? []) {
    if (file?.$ref) add(resolveRef(pluginManifestPath, file.$ref));
  }

  return Array.from(assets).sort();
}

function walkDir(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const inner of walkDir(full)) {
        files.push(path.join(entry.name, inner));
      }
    } else {
      files.push(entry.name);
    }
  }
  return files.map(f => f.replace(/\\/g, '/'));
}
