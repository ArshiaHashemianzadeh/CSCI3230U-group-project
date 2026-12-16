import useInstallPrompt from '../hooks/useInstallPrompt';

export default function InstallButton() {
  const { canInstall, install } = useInstallPrompt();
  if (!canInstall) return null;

  return (
    <button type="button" className="install-button" onClick={install}>
      Install app
    </button>
  );
}