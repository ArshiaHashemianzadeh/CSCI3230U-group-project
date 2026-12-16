// AI assisted with commenting

// Runs when the Service Worker is first installed.
self.addEventListener('install', () => {
  // Logs a message to the browser console confirming installation.
  console.log('[sw] installed');
});

// Runs when the Service Worker becomes active.
self.addEventListener('activate', () => {
  // Logs a message confirming that the Service Worker is activated.
  console.log('[sw] activated');
});

// Intercepts network requests made by the application.
self.addEventListener('fetch', (event) => {
  // Logs the URL of each request intercepted by the Service Worker.
  console.log('[sw] request:', event.request.url);
});