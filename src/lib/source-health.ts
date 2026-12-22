import { getConfig } from './config';
import { db } from './db';

type Source = Awaited<ReturnType<typeof getConfig>>['SourceConfig'][number];

export interface SourceHealthSummary {
  total: number;
  ok: number;
  invalid: number;
  invalidKeys: string[];
  checkedAt: string;
}

async function probe(source: Source): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const url = new URL(source.api);
    url.searchParams.set('ac', 'videolist');
    url.searchParams.set('wd', 'test');
    const response = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: 'application/json, text/xml, */*', 'User-Agent': 'Mozilla/5.0' },
    });
    if (!response.ok) return `HTTP ${response.status}`;
    const text = await response.text();
    if (text.includes('<list') || text.includes('<rss') || text.includes('<video>')) return null;
    const data = JSON.parse(text) as Record<string, unknown>;
    if (Array.isArray(data.list) || Array.isArray(data.class) || data.code === 1 || data.code === '1') {
      return null;
    }
    return 'Unexpected response';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  } finally {
    clearTimeout(timer);
  }
}

/** Probe every source and mark invalid ones. Marking only: a probe can fail transiently
 *  or be blocked by the source, so it never disables a source by itself. */
export async function checkSourceHealth(): Promise<SourceHealthSummary> {
  const config = await getConfig();
  const sources = config.SourceConfig || [];
  const checkedAt = new Date().toISOString();
  const invalidKeys: string[] = [];
  for (let i = 0; i < sources.length; i += 8) {
    await Promise.all(
      sources.slice(i, i + 8).map(async (source) => {
        const error = await probe(source);
        source.healthCheckedAt = checkedAt;
        // Restore anything an earlier auto-disable turned off.
        if (source.autoDisabled) source.disabled = false;
        source.autoDisabled = false;
        if (error) {
          source.healthStatus = 'invalid';
          source.healthError = error.slice(0, 200);
          invalidKeys.push(source.key);
        } else {
          source.healthStatus = 'ok';
          delete source.healthError;
        }
      })
    );
  }
  await db.saveAdminConfig(config);
  return {
    total: sources.length,
    ok: sources.length - invalidKeys.length,
    invalid: invalidKeys.length,
    invalidKeys,
    checkedAt,
  };
}
