import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const MEDIAMTX_HLS_BASE = 'http://201.18.192.154:8888';

async function handleHlsProxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  let subpath = pathname.replace(/^\/external-hls/, '') || '/';
  // MediaMTX serves the HLS player HTML at /<streamKey>/ (with trailing slash)
  if (!subpath.endsWith('/') && !subpath.split('/').pop()?.includes('.')) {
    subpath = `${subpath}/`;
  }
  const search = req.nextUrl.search || '';
  const targetUrl = `${MEDIAMTX_HLS_BASE}${subpath}${search}`;

  const headers = new Headers();
  headers.set('cookie', req.headers.get('cookie') || 'cookieCheck=1');
  const range = req.headers.get('range');
  if (range) headers.set('range', range);

  try {
    let response = await fetch(targetUrl, {
      method: req.method,
      headers,
      redirect: 'manual',
      cache: 'no-store',
    });

    // Follow MediaMTX cookieCheck redirect on the server side
    if (response.status >= 300 && response.status < 400) {
      const loc = response.headers.get('location');
      if (loc) {
        const nextUrl = loc.startsWith('http') ? loc : `${MEDIAMTX_HLS_BASE}${loc}`;
        const nextHeaders = new Headers(headers);
        nextHeaders.set('cookie', 'cookieCheck=1');
        response = await fetch(nextUrl, {
          method: req.method,
          headers: nextHeaders,
          redirect: 'follow',
          cache: 'no-store',
        });
      }
    }

    const responseHeaders = new Headers();
    const isHttps = req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
    response.headers.forEach((value, key) => {
      const k = key.toLowerCase();
      if (['content-encoding', 'content-length', 'transfer-encoding', 'connection'].includes(k)) {
        return;
      }
      if (k === 'set-cookie') {
        const cleaned = isHttps
          ? value
          : value
            .replace(/;\s*Secure/gi, '')
            .replace(/;\s*SameSite=None/gi, '; SameSite=Lax')
            .replace(/;\s*Partitioned/gi, '');
        responseHeaders.append('set-cookie', cleaned);
        return;
      }
      responseHeaders.set(key, value);
    });

    // If HTML player, rewrite relative fetch/url paths so ./index.m3u8 resolves under /external-hls/<streamKey>/
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      let html = await response.text();
      const baseHref = `/external-hls${subpath}`;
      if (!html.includes('<base ')) {
        html = html.replace('<head>', `<head><base href="${baseHref}" />`);
      }
      return new NextResponse(html, {
        status: response.status,
        headers: responseHeaders,
      });
    }

    const body = await response.arrayBuffer();
    return new NextResponse(body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: 'HLS proxy failed', message: err?.message },
      { status: 502 }
    );
  }
}

export const GET = handleHlsProxy;
export const HEAD = handleHlsProxy;
