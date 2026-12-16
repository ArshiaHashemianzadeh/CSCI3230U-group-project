import { useEffect } from 'react';

export default function useServiceWorker() {
  useEffect(()  =>{
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return; 
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => console.log('service worker registered'))
      .catch(() => {
      });
  }, []);
}