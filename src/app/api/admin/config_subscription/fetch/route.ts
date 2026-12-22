import { NextRequest, NextResponse } from 'next/server';
import { getAuthInfoFromCookie } from '@/lib/auth';
export const runtime = 'edge';
function convertFongMi(content: string): string {
  try {
    const cleaned = content.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    const parsed = JSON.parse(cleaned);
    if (!parsed || !Array.isArray(parsed.sites)) return content;
    const api_site: Record<string, { api: string; name: string }> = {};
    parsed.sites.forEach((s: any, i: number) => {
      if (s && typeof s.api === 'string' && s.api.startsWith('http') && s.type !== 3) {
        const key = String(s.key || ('site' + i)).split(' ').join('_');
        api_site[key] = { api: s.api, name: String(s.name || s.key || key) };
      }
    });
    if (!Object.keys(api_site).length) return content;
    return JSON.stringify({ cache_time: 7200, api_site });
  } catch { return content; }
}
export async function POST(request: NextRequest) {
  try {
    const authInfo = getAuthInfoFromCookie(request);
    if (!authInfo || !authInfo.username) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (authInfo.username !== process.env.USERNAME) return NextResponse.json({ error: 'Forbidden' }, { status: 401 });
    const { url } = await request.json();
    if (!url) return NextResponse.json({ error: 'Missing URL' }, { status: 400 });
    const response = await fetch(url);
    if (!response.ok) return NextResponse.json({ error: 'Fetch failed ' + response.status }, { status: response.status });
    const configContent = await response.text();
    let decodedContent;
    try {
      const bs58 = (await import('bs58')).default;
      decodedContent = new TextDecoder().decode(bs58.decode(configContent.trim()));
    } catch (e) { decodedContent = configContent; }
    decodedContent = convertFongMi(decodedContent);
    return NextResponse.json({ success: true, configContent: decodedContent });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
