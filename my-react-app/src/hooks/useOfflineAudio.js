import { useEffect } from 'react';


export default function useOfflineAudio(favourites) {
  const urls = favourites.map((song) => song.previewUrl).filter(Boolean);
  const key = urls.join('\n');
  
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then((registration) => {
      registration.active?.postMessage({
        type: 'SYNC_FAVOURITE_AUDIO',
        urls: key ? key.split('\n') : [],
      });
    });
  }, [key]);
}