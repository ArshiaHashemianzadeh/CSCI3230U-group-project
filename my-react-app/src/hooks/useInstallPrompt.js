import { useEffect, useState } from 'react';

function runningAsApp() {
  return window.matchMedia?.('(display-mode: standalone)').matches ?? false;
}

// Chrome/Edge fire beforeinstallprompt when the app can be installed.
// Safari and Firefox don't, so the button never shows there.
export default function useInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState(null);
  const [installed, setInstalled] = useState(runningAsApp);

  useEffect(() => {
    function handlePrompt(event) {
      event.preventDefault(); // stop Chrome's own banner; we show a button instead
      setPromptEvent(event);
    }
    function handleInstalled() {
      setInstalled(true);
      setPromptEvent(null);
    }
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) return;
    promptEvent.prompt();          // shows Chrome's install dialog
    await promptEvent.userChoice;  // waits for Install or Cancel
    setPromptEvent(null);          // the event can only be used once
  }

  return { canInstall: Boolean(promptEvent) && !installed, install };
}