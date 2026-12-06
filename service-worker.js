const CACHE_NAME = 'shire-invitation-assets-v2';
const ASSET_PATH = /\.(?:avif|gif|jpe?g|png|svg|webp|mp3|ogg|ttf|woff2?)$/i;

self.addEventListener('install', event => {
    const shell = ['index.html', 'css/style.css', 'js/main.js', 'favicon.svg', 'manifest.webmanifest']
        .map(path => new URL(path, self.registration.scope).href);
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(shell))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names
            .filter(name => name.startsWith('shire-invitation-assets-') && name !== CACHE_NAME)
            .map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

async function partialResponse(response, rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader || '');
    if (!match) return response;

    const blob = await response.blob();
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(Number(match[2]), blob.size - 1) : blob.size - 1;
    if (start >= blob.size || end < start) {
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
    }

    const headers = new Headers(response.headers);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Content-Range', `bytes ${start}-${end}/${blob.size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(blob.slice(start, end + 1), { status: 206, headers });
}

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
    if (!ASSET_PATH.test(new URL(request.url).pathname)) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request, { ignoreVary: true });
        if (cached) {
            return request.headers.has('Range') ? partialResponse(cached, request.headers.get('Range')) : cached;
        }

        const response = await fetch(request);
        if (response.ok && response.status === 200 && !request.headers.has('Range')) {
            await cache.put(request, response.clone());
        }
        return response;
    })());
});

self.addEventListener('message', event => {
    if (event.data?.type !== 'PRECACHE_ASSETS' || !Array.isArray(event.data.urls)) return;
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        for (const rawUrl of event.data.urls) {
            const url = new URL(rawUrl, self.registration.scope);
            if (url.origin !== self.location.origin || !ASSET_PATH.test(url.pathname)) continue;
            const request = new Request(url.href, { credentials: 'same-origin' });
            if (await cache.match(request, { ignoreVary: true })) continue;
            try {
                const response = await fetch(request);
                if (response.ok && response.status === 200) await cache.put(request, response);
            } catch {
                // Continue in order when an optional asset is unavailable.
            }
        }
    })());
});
