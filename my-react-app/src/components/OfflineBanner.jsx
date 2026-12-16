import useOnlineStatus from '../hooks/useOnlineStatus';

export default function OfflineBanner() {
  const isOnline = useOnlineStatus();

  return (
    <div className="offline-banner-region" role="status">
      {!isOnline && (
        <p className="offline-banner">
          <strong>You're offline.</strong> Your favourites and your
          reviews still work. New searches need a connection.
        </p>
      )}
    </div>
  );
}