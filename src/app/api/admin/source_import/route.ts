/* eslint-disable @typescript-eslint/no-explicit-any, no-console */
import { NextRequest, NextResponse } from 'next/server';

import { getAuthInfoFromCookie } from '@/lib/auth';
import { getConfig, refineConfig, saveConfig } from '@/lib/config';

export const runtime = 'edge';

function parseLooseJson(text: string): any {
  const cleaned = text
    .replace(/^\uFEFF/, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('未找到 JSON 内容');
  return JSON.parse(cleaned.slice(start, end + 1));
}

function cleanName(name: string): string {
  return name.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}️]/gu, '').trim() || '未命名源';
}

export async function POST(request: NextRequest) {
  try {
    const authInfo = getAuthInfoFromCookie(request);
    if (!authInfo || !authInfo.username) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { input } = await request.json();
    if (!input || typeof input !== 'string' || !input.trim()) {
      return NextResponse.json({ error: '请粘贴配置链接或 JSON' }, { status: 400 });
    }
    const trimmed = input.trim();
    let text = trimmed;
    if (/^https?:\/\/\S+$/.test(trimmed)) {
      const res = await fetch(trimmed, {
        headers: { 'User-Agent': 'Mozilla/5.0 LunaTV source-import' },
      });
      if (!res.ok) throw new Error(`拉取配置失败：HTTP ${res.status}`);
      text = await res.text();
    }
    const parsed = parseLooseJson(text);
    const candidates: any[] = [];
    if (Array.isArray(parsed.sites)) candidates.push(...parsed.sites);
    if (parsed.api_site && typeof parsed.api_site === 'object') {
      for (const [key, value] of Object.entries<any>(parsed.api_site)) {
        candidates.push({ key, ...value });
      }
    }
    if (!candidates.length) {
      return NextResponse.json(
        { error: '配置中未找到 sites 或 api_site' },
        { status: 400 }
      );
    }
    let adminConfig = await getConfig();
    let configFile: any = {};
    try {
      configFile = JSON.parse(adminConfig.ConfigFile || '{}');
    } catch {
      configFile = {};
    }
    if (!configFile.api_site || typeof configFile.api_site !== 'object') {
      configFile.api_site = {};
    }
    for (const source of adminConfig.SourceConfig || []) {
      if (source.key && source.api && !configFile.api_site[source.key]) {
        configFile.api_site[source.key] = {
          api: source.api,
          name: source.name,
          ...(source.detail ? { detail: source.detail } : {}),
        };
      }
    }
    const existingApis = new Set(
      Object.values<any>(configFile.api_site).map((s) => s.api)
    );
    let imported = 0;
    let skippedSpider = 0;
    let skippedOther = 0;
    for (const site of candidates) {
      const api = typeof site?.api === 'string' ? site.api.trim() : '';
      if (Number(site?.type) === 3 || api.startsWith('csp_')) {
        skippedSpider++;
        continue;
      }
      if (!/^https?:\/\//.test(api) || existingApis.has(api)) {
        skippedOther++;
        continue;
      }
      let key =
        String(site.key || site.name || `source${imported + 1}`)
          .replace(/[^\w-]/g, '_')
          .slice(0, 60) || `source${imported + 1}`;
      let suffix = 2;
      const baseKey = key;
      while (configFile.api_site[key]) key = `${baseKey}_${suffix++}`;
      configFile.api_site[key] = {
        api,
        name: cleanName(String(site.name || key)),
        ...(typeof site.detail === 'string' && /^https?:\/\//.test(site.detail)
          ? { detail: site.detail }
          : {}),
      };
      existingApis.add(api);
      imported++;
    }
    adminConfig.ConfigFile = JSON.stringify(configFile, null, 2);
    if (adminConfig.ConfigSubscribtion) {
      adminConfig.ConfigSubscribtion.AutoUpdate = false;
    }
    adminConfig = refineConfig(adminConfig);
    await saveConfig(adminConfig);
    const total = (adminConfig.SourceConfig || []).length;
    return NextResponse.json({
      success: true,
      imported,
      skippedSpider,
      skippedOther,
      total,
      message: `导入 ${imported} 个接口源，跳过 ${skippedSpider} 个爬虫源${skippedOther ? `，跳过 ${skippedOther} 个重复/无效源` : ''}，现有共 ${total} 个源`,
    });
  } catch (error: any) {
    console.error('源转换导入失败:', error);
    return NextResponse.json(
      { error: error?.message || '源转换导入失败' },
      { status: 500 }
    );
  }
}
