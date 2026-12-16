// AI-assisted - see AI-USAGE.md #9

const CACHE_NAME = 'muzic-v1';
const ITUNES_CACHE = 'muzic-itunes-v1';
const COVERS_CACHE = 'muzic-covers-v1';
const AUDIO_CACHE = 'muzic-audio-v1';

const MAX_COVER_IMAGES = 80;

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest'
];



// INSTALL: Cache the app shell, icons, and Vite bundles.
self.addEventListener('install', (event) => {
  console.log('[sw] installing');

  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // Cache the main application files.
      await cache.addAll(APP_SHELL);

      // Read the PWA manifest to discover icon filenames.
      const manifestResponse = await fetch('/manifest.webmanifest');

      if (!manifestResponse.ok) {
        throw new Error('Could not load PWA manifest');
      }

      const manifest = await manifestResponse.json();

      // Automatically collect all icon paths.
      const icons = (manifest.icons || []).map(icon => icon.src);

      // Cache the icons.
      await cache.addAll(icons);

      

      // Read the built HTML file.
      const html = await (await cache.match('/index.html')).text();

      // Find Vite's generated JavaScript and CSS bundle paths.
      const bundles = [
        ...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)
      ].map(match => match[1]);

      // Cache all the Vite bundles.
      await cache.addAll(bundles);

      console.log('[sw] app shell, icons and assets cached');
    })()
  );
});

// ACTIVATE: Remove outdated Muzic caches.
self.addEventListener('activate', (event) => {
  console.log('[sw] activated');

  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      // Keep the current app, iTunes, and cover image caches.
      const currentCaches = [
        CACHE_NAME,
        ITUNES_CACHE,
        COVERS_CACHE,
        AUDIO_CACHE
      ];

      // Delete older Muzic caches.
      await Promise.all(
        cacheNames
          .filter(name =>
            name.startsWith('muzic-') && !currentCaches.includes(name)
          )
          .map(name => caches.delete(name))
      );

      // Take control of the application immediately.
      await self.clients.claim();
    })()
  );
});
// MESSAGE: the page sends this when the user clicks "Refresh" on the update message.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
 if (event.data?.type === 'SYNC_FAVOURITE_AUDIO') {
    event.waitUntil(syncFavouriteAudio(event.data.urls ?? []));
  }  
});
// FETCH: Apply different caching strategies depending on the request.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Only handle GET requests.
  if (request.method !== 'GET') {
    return;
  }

  // AUDIO: online, straight from Apple as before. Offline, from the saved favourites.
  if (request.destination === 'audio') {
    event.respondWith(handleFavouriteAudioFetch(request));
    return;
  }

  // STRATEGY 1: Pages - Network First.
  // Try the network, then fall back to the cached app shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch (error) {
          console.log('[sw] offline: loading cached app shell');

          const cache = await caches.open(CACHE_NAME);
          const cachedPage = await cache.match('/index.html');

          if (cachedPage) {
            return cachedPage;
          }

          throw error;
        }
      })()
    );

    return;
  }

  // STRATEGY 2: Our own files (Vite bundles, icons, manifest) - Cache First.
  // Vite renames bundles when they change, so cached copies are safe to reuse.
  // (Page loads are already handled above, so this only catches files.)
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedAsset = await cache.match(request);

        if (cachedAsset) {
          return cachedAsset;
        }

        const response = await fetch(request);

        // Cache successful responses for future requests.
        if (response.ok) {
          await cache.put(request, response.clone());
        }

        return response;
      })()
    );

    return;
  }

  // STRATEGY 3: iTunes API - Network First.
  // Always try to get fresh iTunes data (chart, search, song lookups) before using cached data.
  if (url.hostname === 'itunes.apple.com') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ITUNES_CACHE);

        try {
          const response = await fetch(request);

          // Cache successful API responses.
          if (response.ok) {
            await cache.put(request, response.clone());
          }

          return response;
        } catch (error) {
          console.log('[sw] iTunes unavailable: checking cache');

          const cachedResponse = await cache.match(request);

          if (cachedResponse) {
            return cachedResponse;
          }

          throw error;
        }
      })()
    );

    return;
  }
  

  // STRATEGY 4: Apple cover art - Cache First.
  // Keep a maximum of 80 cached cover images.
  if (url.hostname.endsWith('mzstatic.com')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(COVERS_CACHE);

        // Return the cached image if it already exists.
        const cachedImage = await cache.match(request);

        if (cachedImage) {
          return cachedImage;
        }

        // Otherwise, download the image.
        const response = await fetch(request);

        // Cache successful or opaque image responses.
        if (response.ok || response.type === 'opaque') {
          await cache.put(request, response.clone());

          // Remove the oldest cached entries if the limit is exceeded.
          const keys = await cache.keys();

          while (keys.length > MAX_COVER_IMAGES) {
            await cache.delete(keys.shift());
          }
        }

        return response;
      })()
    );

    return;
  }
});

// Download favourite previews and remove unfavourited previews.
async function syncFavouriteAudio(urls) {
  const cache = await caches.open(AUDIO_CACHE);

  // Remove duplicates and invalid/empty URLs.
  const favouriteUrls = new Set(
    urls.filter((url) => typeof url === 'string' && url.length > 0)
  );

  // Remove audio files that are no longer favourites.
  for (const request of await cache.keys()) {
    if (!favouriteUrls.has(request.url)) {
      await cache.delete(request);
    }
  }

  // Download previews that aren't already cached.
  for (const url of favouriteUrls) {
    if (await cache.match(url)) continue;

    try {
      let response;

      // First try CORS so we can read the audio data; fall back to an opaque copy.
      try {
        response = await fetch(url, { mode: 'cors', cache: 'no-store' });
      } catch (error) {
        console.warn('[sw] CORS/network failure, trying no-cors:', url);
        response = await fetch(url, { mode: 'no-cors', cache: 'no-store' });
      }

      // Don't save Apple's error pages (404 etc.).
      if (response.type !== 'opaque' && !response.ok) {
        throw new Error(`Audio download failed: ${response.status}`);
      }

      await cache.put(url, response);
      console.log('[sw] cached favourite audio:', url);
    } catch (error) {
      console.error('[sw] failed to cache audio:', url, error);
    }
  }
}
// Return a partial response from a complete cached audio file.
async function createRangeResponse(response, rangeHeader) {
  // Opaque responses cannot be read or modified.
  if (response.type === 'opaque') {
    return response;
  }

  const buffer = await response.arrayBuffer();
  const fileSize = buffer.byteLength;

  const match = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);

  if (!match) {
    return new Response(null, {
      status: 416,
      headers: {
        'Content-Range': `bytes */${fileSize}`
      }
    });
  }

  const startValue = match[1];
  const endValue = match[2];

  let start;
  let end;

  // Suffix range: bytes=-500
  if (startValue === '') {
    const suffixLength = Number(endValue);

    if (!Number.isInteger(suffixLength) || suffixLength <= 0) {
      return new Response(null, {
        status: 416,
        headers: {
          'Content-Range': `bytes */${fileSize}`
        }
      });
    }

    start = Math.max(fileSize - suffixLength, 0);
    end = fileSize - 1;
  } else {
    start = Number(startValue);
    end = endValue === '' ? fileSize - 1 : Number(endValue);
  }

  // Validate the requested range.
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    start >= fileSize ||
    end < start
  ) {
    return new Response(null, {
      status: 416,
      headers: {
        'Content-Range': `bytes */${fileSize}`
      }
    });
  }

  end = Math.min(end, fileSize - 1);

  // Extract the requested bytes.
  const chunk = buffer.slice(start, end + 1);

  return new Response(chunk, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': response.headers.get('Content-Type') || 'audio/mp4',
      'Content-Length': chunk.byteLength.toString(),
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes'
    }
  });
}

// Try Apple's server first; use the saved preview when offline.
async function handleFavouriteAudioFetch(request) {
  const cache = await caches.open(AUDIO_CACHE);

  try {
    // Network first: preserve the original Range header.
    return await fetch(request);
  } catch (error) {
    console.warn('[sw] audio network unavailable, using cache:', request.url);

    const cachedResponse = await cache.match(request.url);

    if (!cachedResponse) {
      return new Response('Audio unavailable offline', {
        status: 503,
        statusText: 'Service Unavailable'
      });
    }

    const rangeHeader = request.headers.get('Range');

    // No Range header: return the complete saved audio.
    if (!rangeHeader) {
      return cachedResponse;
    }

    // Opaque responses cannot be sliced.
    if (cachedResponse.type === 'opaque') {
      return cachedResponse;
    }

    // Serve the requested portion of the saved audio.
    return createRangeResponse(cachedResponse, rangeHeader);
  }
}