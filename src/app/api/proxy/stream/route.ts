import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { isAllowedProxyUrl } from '@/lib/url-security';

export const runtime = 'edge';

// FLV/TS 直播流式代理：不缓冲整个响应，避免跨域与防盗链问题
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');
  const source = searchParams.get('moontv-source');
  if (!url) return NextResponse.json({ error: 'Missing url' }, { status: 400 });
  const decodedUrl = decodeURIComponent(url);
  if (!isAllowedProxyUrl(decodedUrl, 'm3u8')) return NextResponse.json({ error: 'URL not allowed' }, { status: 403 });
  const config = await getConfig();
  const liveSource = config.LiveConfig?.find((s: any) => s.key === source);
  if (!liveSource) return NextResponse.json({ error: 'Source not found' }, { status: 404 });
  const upstream = await fetch(decodedUrl, { headers: { 'User-Agent': liveSource.ua || 'AptvPlayer/1.4.10', Referer: new URL(decodedUrl).origin + '/' } });
  if (!upstream.ok || !upstream.body) return NextResponse.json({ error: 'Upstream error' }, { status: upstream.status || 502 });
  return new Response(upstream.body, { status: 200, headers: { 'Content-Type': upstream.headers.get('content-type') || 'video/x-flv', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' } });
}
