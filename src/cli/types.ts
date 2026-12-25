/** @format */

export type Config = {
  token: string;
};

export type PluginManifest = {
  $schema?: string;
  id: string;
  name: string;
  version: string;
  author?: string;
  description?: string | { $ref: string };
  changelog?: { $ref: string };
  category?: string;
  homepage?: string;
  compatibleVersion?: string | { min?: string; max?: string };
  icon?: { $ref: string };
  extensions?: Array<{ $ref: string }>;
  presets?: Array<{ $ref: string }>;
  prefabs?: Array<{ $ref: string }>;
  datasets?: Array<{ $ref: string }>;
  themes?: Array<{ id: string; label: string; src: { $ref: string } | string }>;
  locales?: Array<{ id: string; label: string; src: { $ref: string } | string }>;
  /**
   * Files the package keeps although nothing in this version uses them. Campaigns made from an
   * older version use the plugin's files where they are installed, so a file that a version
   * removes stops showing in those campaigns. List it here to keep it.
   */
  files?: Array<{ $ref: string }>;
};

export type PluginDistribution = {
  $schema?: string;
  version?: string;
  packageUrl: string;
  hash: string;
  assets: string[];
};

export type ApiCategory = {
  id: number;
  name: string;
  slug: string;
};

export type ApiPublishResponse = {
  version: string;
  plugin_id: string;
  package_url: string;
  plugin_json_url: string;
  published_at: string;
};

export type ApiUser = {
  id: number;
  name: string;
  email: string;
};
