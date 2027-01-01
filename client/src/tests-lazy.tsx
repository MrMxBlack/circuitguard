import { Component, Suspense, useState, type ReactNode } from "react";

/* Round 201 public preparation step 6 (S-239): Tests view load path.
   Every round pack, opening and failure ledger panel in Tests renders
   as one collapsed searchable row. The panel component itself is not
   mounted, and none of its queries run, until the row is opened.
   Closing a row unmounts the panel again, so a query invalidation can
   only ever refetch the panels that are actually open, never the
   whole Tests view. No panel, feature, register entry, ledger entry
   or data row is removed by this wrapper. */

class PanelErrorBoundary extends Component<
  { label: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="cg-inset p-4 mb-5" role="alert">
          <p className="font-bold">{this.props.label} could not load.</p>
          <p className="text-sm mt-1" style={{ color: "var(--dim)" }}>
            Close this row and open it again to retry. Nothing was removed;
            the panel stays reachable from this row.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function LazyPanel({
  label,
  group,
  query,
  children,
}: {
  label: string;
  group: string;
  query: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = `${label} ${group}`.toLowerCase();
  if (tokens.length > 0 && !tokens.every((token) => haystack.includes(token))) {
    return null;
  }
  return (
    <div className="mb-2.5">
      <button
        type="button"
        data-lazy-panel={label}
        aria-label={`${open ? "Close" : "Open"} ${label}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="w-full text-left rounded-2xl px-4 py-3 flex items-center gap-3"
        style={{
          minHeight: "3.25rem",
          background: open ? "rgba(34,211,238,0.10)" : "var(--surface2)",
          border: `1px solid ${open ? "rgba(34,211,238,0.45)" : "var(--border)"}`,
          color: "var(--text)",
        }}
      >
        <span className="flex-1 min-w-0">
          <span className="block font-bold leading-snug">{label}</span>
          <span className="block text-xs font-semibold mt-0.5" style={{ color: "var(--dim)" }}>
            {group} · {open ? "open, queries running only for this panel" : "collapsed, not mounted, no query runs until opened"}
          </span>
        </span>
        <span aria-hidden="true" className="mono font-extrabold flex-none" style={{ color: "var(--accent)" }}>
          {open ? "−" : "+"}
        </span>
      </button>
      {open && (
        <div className="mt-2.5">
          <PanelErrorBoundary label={label}>
            <Suspense
              fallback={
                <div className="cg-inset p-4 mb-5" role="status">
                  <p className="font-semibold" style={{ color: "var(--dim)" }}>
                    Loading {label}…
                  </p>
                </div>
              }
            >
              {children}
            </Suspense>
          </PanelErrorBoundary>
          <button
            type="button"
            aria-label={`Close ${label} after panel`}
            onClick={() => setOpen(false)}
            className="w-full rounded-2xl px-4 py-3 font-bold mb-2.5"
            style={{
              minHeight: "3rem",
              background: "var(--surface2)",
              border: "1px solid var(--border)",
              color: "var(--dim)",
            }}
          >
            Close {label}
          </button>
        </div>
      )}
    </div>
  );
}
