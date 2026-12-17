// The browser installs this script and the entire self-contained document as
// one unit. No separate asset cache, version lookup or network fallback.
const game = GAME_DOCUMENT;
const start = new URL(self.registration.scope);
async function install() {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(game));
  const hex = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
  if (hex !== 'BUILD_DIGEST') throw Error('Incomplete game');
  await self.skipWaiting();
}
self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'GET' && url.origin === start.origin && url.pathname === start.pathname) {
    event.respondWith(new Response(game, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Garage-Source': 'installed',
      },
    }));
  }
});
