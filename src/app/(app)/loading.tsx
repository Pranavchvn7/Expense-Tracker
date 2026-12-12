// Shown immediately on navigation while the next page's data loads. Also lets Next prefetch
// the page shell, which is what makes tab switches feel instant. The bar and the text tell the
// person that something is happening, so a slow page never looks frozen.
export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="route-bar" aria-hidden="true" />
      <p className="route-status" role="status">Loading your data…</p>
      <div className="skeleton title" />
      <div className="grid stats">
        <div className="skeleton stat" />
        <div className="skeleton stat" />
        <div className="skeleton stat" />
        <div className="skeleton stat" />
      </div>
      <div className="section skeleton block" />
    </div>
  );
}
