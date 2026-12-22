/* eslint-disable @typescript-eslint/no-explicit-any */

import { NextRequest, NextResponse } from 'next/server';

import { getConfig } from '@/lib/config';

export const runtime = 'edge';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');
  const source = searchParams.get('moontv-source');

  if (!url) {
    return NextResponse.json({ error: 'Missing url' }, { status: 400 });
  }
  const config = await getConfig();
  const liveSource = config.LiveConfig?.find((s: any) => s.key === source);
  if (!liveSource) {
    return NextResponse.json({ error: 'Source not found' }, { status: 404 });
  }
  const ua = liveSource.ua || 'AptvPlayer/1.4.10';

  try {
    const decodedUrl = decodeURIComponent(url); const lower = decodedUrl.toLowerCase(); const path = lower.split(/[?#]/)[0]; const byUrl = /^rtmps?:\/\//.test(lower) ? 'rtmp' : /^(webrtc|whep):\/\//.test(lower) || lower.includes('/whep') ? 'whep' : path.endsWith('.flv') ? 'flv' : /\.(ts|m2ts|mts)$/.test(path) ? 'ts' : /\.(mp4|m4v|webm|mov)$/.test(path) ? 'mp4' : path.endsWith('.m3u8') ? 'm3u8' : null; if (byUrl) return NextResponse.json({ success: true, type: byUrl }, { status: 200 });

    const response = await fetch(decodedUrl, {
      cache: 'no-cache',
      redirect: 'follow',
      credentials: 'same-origin',
      headers: {
        'User-Agent': ua,
      },
    });

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to fetch', message: response.statusText }, { status: 500 });
    }

    const contentType = response.headers.get('Content-Type');
    if (response.body) {
      response.body.cancel();
    }
    if (contentType?.includes('video/mp4')) {
      return NextResponse.json({ success: true, type: 'mp4' }, { status: 200 });
    }
    if (contentType?.includes('flv')) {
      return NextResponse.json({ success: true, type: 'flv' }, { status: 200 });
    }
    if (contentType?.includes('mp2t') || contentType?.includes('video/ts')) return NextResponse.json({ success: true, type: 'ts' }, { status: 200 }); return NextResponse.json({ success: true, type: 'm3u8' }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch', message: error }, { status: 500 });
  }
}
