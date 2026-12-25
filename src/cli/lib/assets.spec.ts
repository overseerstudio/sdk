/** @format */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { collectAssets } from './assets';

describe('collectAssets', () => {
  let tmpDir: string;
  let pluginDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'overseer-assets-'));
    pluginDir = path.join(tmpDir, 'plugin');
    fs.mkdirSync(pluginDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function write(rel: string, contents = 'x'): void {
    const full = path.join(pluginDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, contents);
  }

  function writeJson(rel: string, obj: unknown): void {
    write(rel, JSON.stringify(obj));
  }

  function buildFullTree(): void {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      extensions: [{ $ref: './extensions/intro/manifest.json' }],
      presets: [{ $ref: './presets/main/manifest.json' }],
      themes: [{ src: { $ref: './themes/dark.css' } }],
      locales: [{ src: { $ref: './locales/en.json' } }],
    });

    writeJson('extensions/intro/manifest.json', {
      icon: { $ref: './icon.png' },
      source: { $ref: './dist/index.js' },
    });
    write('extensions/intro/icon.png');
    write('extensions/intro/dist/index.js', 'code');
    write('extensions/intro/dist/chunk.js', 'chunk');
    write('extensions/intro/dist/index.js.map', 'sourcemap');

    writeJson('presets/main/manifest.json', {
      assets: [{ $ref: './assets/map.png' }],
      state: {
        screens: [{ backgroundPath: { $ref: './assets/bg.jpg' } }],
        tiles: [{ config: { image: { $ref: './assets/tile.png' } } }],
      },
    });
    write('presets/main/assets/map.png');
    write('presets/main/assets/bg.jpg');
    write('presets/main/assets/tile.png');

    write('themes/dark.css');
    write('locales/en.json');
  }

  async function collect(): Promise<string[]> {
    const manifest = JSON.parse(fs.readFileSync(path.join(pluginDir, 'manifest.json'), 'utf-8'));
    return collectAssets(pluginDir, manifest);
  }

  it('collects every referenced file and returns a sorted list', async () => {
    buildFullTree();
    const assets = await collect();
    expect(assets).toEqual([
      'extensions/intro/dist/chunk.js',
      'extensions/intro/dist/index.js',
      'extensions/intro/icon.png',
      'extensions/intro/manifest.json',
      'locales/en.json',
      'manifest.json',
      'presets/main/assets/bg.jpg',
      'presets/main/assets/map.png',
      'presets/main/assets/tile.png',
      'presets/main/manifest.json',
      'themes/dark.css',
    ]);
  });

  it('excludes .map files from the sibling source directory walk', async () => {
    buildFullTree();
    const assets = await collect();
    expect(assets).not.toContain('extensions/intro/dist/index.js.map');
  });

  it('resolves nested preset tile config $refs', async () => {
    buildFullTree();
    const assets = await collect();
    expect(assets).toContain('presets/main/assets/tile.png');
  });

  it('resolves preset screen backgroundPath $refs', async () => {
    buildFullTree();
    const assets = await collect();
    expect(assets).toContain('presets/main/assets/bg.jpg');
  });

  it('throws when a preset tile puts a $ref at the root of config', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      presets: [{ $ref: './presets/main/manifest.json' }],
    });
    writeJson('presets/main/manifest.json', {
      state: {
        screens: [],
        tiles: [{ config: { $ref: './assets/tile.png' } }],
      },
    });
    write('presets/main/assets/tile.png');

    await expect(collect()).rejects.toThrow(/\$ref cannot sit at the root of "config"/);
  });

  it('packages prefabs with every file their tiles reference, nested ones included', async () => {
    writeJson('manifest.json', {
      id: 'test/decks',
      name: 'Decks',
      version: '1.0.0',
      prefabs: [{ $ref: './prefabs/tarot/manifest.json' }],
    });
    writeJson('prefabs/tarot/manifest.json', {
      id: 'tarot',
      label: 'Tarot',
      tiles: [
        {
          type: '@overseer/cards',
          config: {
            back: { $ref: './assets/back.webp' },
            cards: [
              { id: 'fool', name: 'The Fool', image: { $ref: './assets/00.webp' } },
              { id: 'magician', name: 'The Magician', image: { $ref: './assets/01.webp' } },
            ],
          },
        },
      ],
    });
    write('prefabs/tarot/assets/back.webp');
    write('prefabs/tarot/assets/00.webp');
    write('prefabs/tarot/assets/01.webp');

    expect(await collect()).toEqual([
      'manifest.json',
      'prefabs/tarot/assets/00.webp',
      'prefabs/tarot/assets/01.webp',
      'prefabs/tarot/assets/back.webp',
      'prefabs/tarot/manifest.json',
    ]);
  });

  it('throws when a prefab tile puts a $ref at the root of config', async () => {
    writeJson('manifest.json', {
      id: 'test/decks',
      name: 'Decks',
      version: '1.0.0',
      prefabs: [{ $ref: './prefabs/bad.json' }],
    });
    writeJson('prefabs/bad.json', {
      id: 'bad',
      label: 'Bad',
      tiles: [{ config: { $ref: './assets/x.png' } }],
    });

    await expect(collect()).rejects.toThrow('a $ref cannot sit at the root of "config"');
  });

  it('throws when a nested prefab file is missing', async () => {
    writeJson('manifest.json', {
      id: 'test/decks',
      name: 'Decks',
      version: '1.0.0',
      prefabs: [{ $ref: './prefabs/tarot.json' }],
    });
    writeJson('prefabs/tarot.json', {
      id: 'tarot',
      label: 'Tarot',
      tiles: [{ config: { cards: [{ id: 'a', image: { $ref: './missing.webp' } }] } }],
    });

    await expect(collect()).rejects.toThrow('Missing referenced file: prefabs/missing.webp');
  });

  it('collects the images a theme names in its CSS, relative to the CSS file', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      themes: [{ src: { $ref: './themes/look/theme.css' } }],
    });
    write(
      'themes/look/theme.css',
      `:root {
        --tile-border: url(./borders/frame.png) 12 fill / 24px round;
        --tile-border-focus: url('./borders/frame-focus.png') 12 fill;
        --x: url( "borders/frame.png?v=2" );
        --y: url(data:image/png;base64,AA) url(https://a.b/c.png) url(/abs.png) url(#mask) url("");
      }`,
    );
    write('themes/look/borders/frame.png');
    write('themes/look/borders/frame-focus.png');
    const assets = await collect();
    expect(assets).toContain('themes/look/borders/frame.png');
    expect(assets).toContain('themes/look/borders/frame-focus.png');
    expect(assets.filter(a => a.includes('borders/frame.png'))).toHaveLength(1);
    expect(assets.some(a => /^(data:|https:|\/|#)|abs\.png/.test(a))).toBe(false);
  });

  it('throws when a theme names an image that is missing', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      themes: [{ src: { $ref: './themes/look/theme.css' } }],
    });
    write('themes/look/theme.css', ':root { --tile-border: url(./borders/gone.png); }');
    await expect(collect()).rejects.toThrow(
      'Missing referenced file: themes/look/borders/gone.png',
    );
  });

  it('dedupes duplicate $refs', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      themes: [{ src: { $ref: './themes/dark.css' } }, { src: { $ref: './themes/dark.css' } }],
    });
    write('themes/dark.css');
    const assets = await collect();
    expect(assets.filter(a => a === 'themes/dark.css')).toHaveLength(1);
  });

  it('throws with the relative path when a referenced file is missing', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      extensions: [{ $ref: './extensions/broken/manifest.json' }],
    });
    writeJson('extensions/broken/manifest.json', {
      icon: { $ref: './icon.png' },
    });
    await expect(collect()).rejects.toThrow('extensions/broken/icon.png');
  });

  it('packages a $ref description file but not an inline description', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      description: { $ref: './README.md' },
    });
    write('README.md', '# Readme');
    const assets = await collect();
    expect(assets).toContain('README.md');
  });

  it('packages the plugin-level icon', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      icon: { $ref: './assets/icon.png' },
    });
    write('assets/icon.png');
    const assets = await collect();
    expect(assets).toContain('assets/icon.png');
  });

  it('does not package a changelog $ref (sent as a separate API field)', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      changelog: { $ref: './changelogs/1.0.0.md' },
    });
    write('changelogs/1.0.0.md', '- release');
    const assets = await collect();
    expect(assets).toEqual(['manifest.json']);
  });

  it('packages the files a manifest keeps for older versions', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      files: [{ $ref: './presets/assets/old-map.webp' }, { $ref: 'presets/assets/old-clip.mov' }],
    });
    write('presets/assets/old-map.webp');
    write('presets/assets/old-clip.mov');
    const assets = await collect();
    expect(assets).toEqual([
      'manifest.json',
      'presets/assets/old-clip.mov',
      'presets/assets/old-map.webp',
    ]);
  });

  it('throws when a kept file is missing', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      files: [{ $ref: './presets/assets/gone.webp' }],
    });
    await expect(collect()).rejects.toThrow('Missing referenced file: presets/assets/gone.webp');
  });

  it('handles a manifest with no optional sections', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
    });
    const assets = await collect();
    expect(assets).toEqual(['manifest.json']);
  });

  it('handles an extension without a source (no walk)', async () => {
    writeJson('manifest.json', {
      id: 'test/plugin',
      name: 'Test',
      version: '1.0.0',
      extensions: [{ $ref: './extensions/iconly/manifest.json' }],
    });
    writeJson('extensions/iconly/manifest.json', {
      icon: { $ref: './icon.png' },
    });
    write('extensions/iconly/icon.png');
    const assets = await collect();
    expect(assets).toEqual([
      'extensions/iconly/icon.png',
      'extensions/iconly/manifest.json',
      'manifest.json',
    ]);
  });
});
