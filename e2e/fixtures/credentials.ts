import fs from 'node:fs';
import path from 'node:path';
import type { WidgetName } from '../widgets';

/**
 * Credentials and real catalog data for live tests (`npm run e2e -- --live`), read from (first found):
 *   1. the E2E_CREDENTIALS environment variable: the JSON itself (how CI passes a GitHub secret);
 *   2. the file named by E2E_CREDENTIALS_FILE;
 *   3. e2e/credentials.json (git-ignored; copy e2e/credentials.example.json).
 * Values are never printed by the tests.
 */
export interface LiveSettings {
  appKey: string;
  placementId: string;
  cloud?: 'aws' | 'azure';
  endpoint?: string;
  /** Real values from the catalog behind this app key. */
  testData: { pid?: string; query?: string; imageUrl?: string };
  /** Extra config for initWidget (optional). */
  config?: Record<string, unknown>;
}

interface CredentialsFile {
  default?: Partial<LiveSettings>;
  widgets?: Partial<Record<string, Partial<LiveSettings>>>;
}

const readCredentials = (): CredentialsFile | null => {
  const fromEnv = process.env['E2E_CREDENTIALS'];
  if (fromEnv) {
    return JSON.parse(fromEnv) as CredentialsFile;
  }
  const file = process.env['E2E_CREDENTIALS_FILE'] ?? path.resolve(__dirname, '../credentials.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) as CredentialsFile : null;
};

/** The live settings for a widget, or null (the live test is then skipped) when its appKey or placementId is missing. */
export const liveSettings = (widget: WidgetName): LiveSettings | null => {
  const creds = readCredentials();
  const merged = { ...creds?.default, ...creds?.widgets?.[widget] };
  if (!merged.appKey || !merged.placementId) {
    return null;
  }
  return {
    appKey: merged.appKey,
    placementId: String(merged.placementId),
    ...(merged.cloud ? { cloud: merged.cloud } : {}),
    ...(merged.endpoint ? { endpoint: merged.endpoint } : {}),
    testData: { ...creds?.default?.testData, ...creds?.widgets?.[widget]?.testData },
    ...(merged.config ? { config: merged.config } : {}),
  };
};

// Same precedence as src/common/client/endpoint.ts: explicit endpoint > cloud domain > legacy.
const CLOUD_DOMAINS = { aws: 'https://multisearch-aw.rezolve.com', azure: 'https://multisearch-az.rezolve.com' };
const LEGACY_ENDPOINT = 'https://multimodal.search.rezolve.com';

/** Fetches the placement's real catalog field mappings, like the production embed snippet does. */
export const fetchFieldMappings = async (s: LiveSettings): Promise<Record<string, string>> => {
  const base = s.endpoint || (s.cloud ? CLOUD_DOMAINS[s.cloud] : LEGACY_ENDPOINT);
  const isCloud = Object.values(CLOUD_DOMAINS).some((d) => base.startsWith(d));
  const configPath = isCloud ? '/v2/widget/configs' : '/v2/widget-configs';
  const url = `${base}${configPath}?app_key=${encodeURIComponent(s.appKey)}&placement_id=${encodeURIComponent(s.placementId)}&return_fields_mappings=true&vtt_source=${encodeURIComponent(process.env['E2E_VTT_SOURCE'] ?? 'visenze_admin')}`;
  // A slow connection to the backend can miss Node's 10 s connect timeout, so try a few times before giving up.
  let response: Response | undefined;
  for (let attempt = 1; !response && attempt <= 4; attempt += 1) {
    try {
      response = await fetch(url);
    } catch (error) {
      if (attempt === 4) {
        throw error;
      }
    }
  }
  if (!response?.ok) {
    throw new Error(`Could not load the placement's field mappings (HTTP ${response?.status}). Check appKey / placementId / cloud / endpoint for this widget.`);
  }
  const json = await response.json() as { fields_mappings?: Record<string, string> };
  if (!json.fields_mappings) {
    throw new Error('The widget-configs response has no fields_mappings for this placement.');
  }
  return json.fields_mappings;
};
