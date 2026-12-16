export default function UpdateToast({ onRefresh }) {
  return (
    <div className="update-toast" role="status">
      <p>A new version of Muzic is ready.</p>
      <button type="button" className="update-button" onClick={onRefresh}>
        Refresh
      </button>
    </div>
  );
}