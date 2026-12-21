// Retire only old Airify shells. Do not touch other sites' storage.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      await Promise.all(
        ['airify-v1-static', 'airify-v2-static'].map((name) =>
          caches.delete(name),
        ),
      )
      await self.registration.unregister()
    })(),
  ),
)
