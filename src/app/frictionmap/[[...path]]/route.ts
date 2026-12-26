const renderOrigin = 'https://friction-map.onrender.com';
const assets = new Set(['', 'portfolio', 'app.js', 'engine.js', 'model.js', 'style.css']);

type Context = RouteContext<'/frictionmap/[[...path]]'>;

async function report(path: string, options?: RequestInit) {
  const response = await fetch(`${renderOrigin}/${path}`, {
    ...options,
    cache: 'no-store',
    redirect: 'error',
  }).catch(() => null);
  if (!response?.headers.get('content-type')?.includes('application/json')) {
    return Response.json({ error: 'Report service unavailable.' }, { status: 502 });
  }
  return new Response(response.body, {
    status: response.status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function GET(_request: Request, context: Context) {
  const { path = [] } = await context.params;
  const resource = path.join('/');
  if (/^api\/reports\/[a-f0-9]{32}$/.test(resource)) return report(resource);
  if (!assets.has(resource)) return new Response(null, { status: 404 });

  const response = await fetch(`${renderOrigin}/${resource}`, {
    next: { revalidate: 3600 },
    redirect: 'error',
  }).catch(() => null);
  if (!response?.ok) return new Response('Friction Map unavailable', { status: 502 });

  const type = response.headers.get('content-type');
  if (!type) return new Response(null, { status: 502 });
  let content = await response.text();
  if (resource === '' || resource === 'portfolio') {
    content = content.replace('<head>', '<head><base href="/frictionmap/">');
  } else if (resource === 'app.js') {
    // The share button resolves against location.href, which lacks a trailing slash.
    content = content.replace("new URL('./',location.href)", "new URL('/frictionmap',location.href)");
  }

  return new Response(content, {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600',
      'X-Robots-Tag': 'noindex',
    },
  });
}

export async function POST(request: Request, context: Context) {
  const { path } = await context.params;
  if (path?.join('/') !== 'api/reports') return new Response(null, { status: 404 });
  const protocol = request.headers.get('x-forwarded-proto') ?? new URL(request.url).protocol.slice(0, -1);
  const publicOrigin = `${protocol}://${request.headers.get('host')}`;
  if (request.headers.get('origin') !== publicOrigin ||
      !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '')) {
    return Response.json({ error: 'Submit a report from the workspace.' }, { status: 403 });
  }

  const body = await request.arrayBuffer();
  if (body.byteLength > 96_000) {
    return Response.json({ error: 'Report too large.' }, { status: 413 });
  }
  return report('api/reports', {
    method: 'POST',
    headers: { Origin: renderOrigin, 'Content-Type': 'application/json' },
    body,
  });
}
