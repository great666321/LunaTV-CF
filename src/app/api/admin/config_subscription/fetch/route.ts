/* eslint-disable no-console */
import { NextRequest, NextResponse } from 'next/server';
import { getAuthInfoFromCookie } from '@/lib/auth';
export const runtime = 'edge';
function convertFongMi(content: string): string {
  try {
    const cleaned = content.replace(/^\s*\/\/.*$/gm, '');
    const parsed = JSON.parse(cleaned);
    if (!parsed || !Array.isArray(parsed.sites)) return content;
    const api_site: Record<string, { api: string; name: string; detail?: string }> = {};
    for (const s of parsed.sites) {
      if (!s || typeof s.api !== 'string' || !/^https?:\/\//.test(s.api)) continue;
      if (s.type === 3) continue;
      const key = String(s.key || s.name || s.api).replace(/[^a-zA-Z0-9_-]/g, '_');
      api_site[key] = { api: s.api, name: String(s.name || s.key || key) };
    }
    if (!Object.keys(api_site).length) return content;
    return JSON.stringify({ cache_time: 7200, api_site });
  } catch { return content; }
}
}
export async function POST(request: NextRequest) {
  try {
    const authInfo = getAuthInfoFromCookie(request);
    if (!authInfo || !authInfo.username) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (authInfo.username !== process.env.USERNAME) return NextResponse.json({ error: '权限不足，只有站长可以拉取配置订阅' }, { status: 401 });
    const { url } = await request.json();
    if (!url) return NextResponse.json({ error: '缺少URL参数' }, { status: 400 });
    const response = await fetch(url);
    if (!response.ok) return NextResponse.json({ error: `请求失败: ${response.status} ${response.statusText}` }, { status: response.status });
    const configContent = await response.text();
    let decodedContent;
    try {
      const bs58 = (await import('bs58')).default;
      decodedContent = new TextDecoder().decode(bs58.decode(configContent.trim()));
    } catch (e) { decodedContent = configContent; }
    decodedContent = convertFongMi(decodedContent);
    return NextResponse.json({ success: true, configContent: decodedContent, message: '配置拉取成功' });
  } catch (error) {
    console.error('拉取配置失败:', error);
    return NextResponse.json({ error: '拉取配置失败' }, { status: 500 });
  }
}
