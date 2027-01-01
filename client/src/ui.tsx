import type { ReactNode } from "react";

/* Shared CIRCUITGUARD design primitives: dark premium security console. */

export const PLANE_SCOPE: Record<string, string> = {
  A: "Identity, policy, authorization, approval, governance",
  B: "Interception, validation, enforcement, controlled execution",
  C: "Evidence, receipts, independent verification, recovery assurance",
};

export function statusColor(v: string): string {
  if (["ALLOW", "VERIFIED", "VERIFIED_WITH_REDACTION", "VERIFIED_PAGE", "VERIFIED_PAGE_WITH_REDACTION", "PASS", "active", "COMPLETED", "RECONCILED", "APPROVED", "NORMAL", "approved", "CHAINED", "CERTAIN", "RECOVERED", "CLOSED", "MATCH"].includes(v)) return "var(--green)";
  if (["DENY", "INVALID", "FAIL", "revoked", "QUARANTINED", "BYPASS_BLOCKED", "REPLAY_REJECTED", "TOCTOU_BLOCKED", "deleted", "rejected", "BLOCKED", "MISMATCH"].includes(v)) return "var(--red)";
  return "var(--amber)";
}
export function Badge({ value, big }: { value: string; big?: boolean }) {
  const c = statusColor(value);
  return (
    <span className={`mono inline-flex items-center gap-1.5 rounded-full font-bold whitespace-nowrap ${big ? "px-3.5 py-1.5 text-sm" : "px-2.5 py-1 text-xs"}`}
      style={{ color: c, border: `1px solid color-mix(in srgb, ${c} 55%, transparent)`, background: `color-mix(in srgb, ${c} 13%, transparent)` }}>
      <span className="inline-block h-1.5 w-1.5 rounded-full flex-none" style={{ background: c, boxShadow: `0 0 8px ${c}` }} />
      {value}
    </span>
  );
}
export function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
export const ICONS = {
  shield: "M12 3l7 2.5V11c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V5.5L12 3z M9 11.5l2 2 4-4.5",
  bolt: "M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z",
  control: "M4 7h9 M17 7h3 M4 17h3 M11 17h9 M13 4v6 M7 14v6",
  proof: "M6 3h9l4 4v14H6z M15 3v4h4 M9.5 14l2 2 3.5-4",
  tests: "M5 12.5l4.5 4.5L19 7.5 M4 20h16",
  registry: "M4 5h16 M4 12h16 M4 19h10 M18.5 16.5l2 2-2 2",
  key: "M14 10a4.5 4.5 0 1 0-4.4 5.6L4 21v-3.5h3.5V14h3.2l1.7-1.7A4.5 4.5 0 0 0 14 10z M15.5 8.5h.01",
  layers: "M12 3l9 5-9 5-9-5 9-5z M3 13l9 5 9-5",
  alert: "M12 4L2.5 20h19L12 4z M12 10v5 M12 17.8h.01",
  chevron: "M6 9l6 6 6-6",
};
/* Brand mark: a circuit node inside a guarded tile. Traces enter the tile,
   meet at one authority node, and leave only through it. */
export function CircuitMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className="flex-none">
      <rect x="2.5" y="2.5" width="43" height="43" rx="12" fill="rgba(34,211,238,0.08)" stroke="var(--accent)" strokeWidth="1.6" />
      <path d="M24 8v9M10 24h9M38 24h-9M15 38v-6h4M33 38v-6h-4" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="24" cy="8" r="2.4" fill="#04070c" stroke="var(--accent)" strokeWidth="1.6" />
      <circle cx="10" cy="24" r="2.4" fill="#04070c" stroke="var(--accent)" strokeWidth="1.6" />
      <circle cx="38" cy="24" r="2.4" fill="#04070c" stroke="var(--accent)" strokeWidth="1.6" />
      <circle cx="15" cy="38" r="2.4" fill="#04070c" stroke="var(--accent)" strokeWidth="1.6" />
      <circle cx="33" cy="38" r="2.4" fill="#04070c" stroke="var(--accent)" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="5" fill="var(--accent)" />
      <circle cx="24" cy="24" r="2" fill="#02141a" />
    </svg>
  );
}
/* Decorative circuit traces for the hero surface. */
export function HeroTraces() {
  return (
    <svg viewBox="0 0 320 220" fill="none" aria-hidden="true"
      className="pointer-events-none absolute -right-16 -top-10 w-80 max-w-none opacity-25 sm:opacity-70">
      <g stroke="var(--accent)" strokeOpacity="0.4" strokeWidth="1.2" className="cg-flow-slow">
        <path d="M320 34 H196 L168 62 H96" />
        <path d="M320 96 H238 L214 120 V176" />
        <path d="M262 -6 V44 L234 72 H150" />
        <path d="M320 160 H276 L252 184 H196" />
        <path d="M196 34 V70 L172 94" />
      </g>
      <g fill="#060b13" stroke="var(--accent)" strokeOpacity="0.75" strokeWidth="1.4">
        <circle cx="96" cy="62" r="4" />
        <circle cx="214" cy="176" r="4" />
        <circle cx="150" cy="72" r="4" />
        <circle cx="196" cy="184" r="4" />
        <circle cx="172" cy="94" r="4" />
      </g>
      <circle cx="238" cy="96" r="5" fill="var(--accent)" className="cg-node-live" />
    </svg>
  );
}
export function Card({ children, id, className = "" }: { children: ReactNode; id?: string; className?: string }) {
  return <section id={id} className={`cg-card p-5 sm:p-6 mb-5 scroll-mt-28 ${className}`}>{children}</section>;
}
export function SectionHead({ title, lead, badge, refCode }: { icon?: string; title: string; lead?: string; badge?: ReactNode; refCode?: string }) {
  return (
    <div className="mb-5">
      {refCode && (
        <p className="mono text-xs font-bold tracking-widest mb-2 flex items-center gap-2" style={{ color: "var(--accent)" }}>
          <span className="inline-block h-2 w-2 rounded-full flex-none" style={{ background: "var(--accent)", boxShadow: "0 0 10px var(--accent)" }} />
          {refCode}
        </p>
      )}
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-[27px] sm:text-3xl font-extrabold leading-[1.12] flex-1" style={{ letterSpacing: "-0.03em" }}>{title}</h2>
        {badge}
      </div>
      <div aria-hidden="true" className="mt-3.5 flex items-center gap-0">
        <span className="h-2 w-2 rounded-full flex-none" style={{ background: "var(--accent)", boxShadow: "0 0 12px var(--accent)" }} />
        <span className="cg-trace-line h-[2px] flex-1 rounded-full" />
        <span className="h-1.5 w-1.5 rounded-full flex-none" style={{ border: "1.5px solid rgba(103,232,249,0.6)" }} />
      </div>
      {lead && <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--dim)" }}>{lead}</p>}
    </div>
  );
}
export function PlaneHead({ code, title, components, lead }: { code: string; title: string; components: string; lead: string }) {
  return (
    <div className="mb-5 cg-card-hero p-6 sm:p-8">
      <HeroTraces />
      <span aria-hidden="true" className="mono pointer-events-none absolute -right-2 -bottom-10 font-extrabold select-none"
        style={{ fontSize: 190, lineHeight: 1, color: "transparent", WebkitTextStroke: "1.5px rgba(103,232,249,0.16)" }}>{code}</span>
      <div className="relative">
        <div className="flex items-start gap-4">
          <span className="mono flex h-16 w-16 flex-none items-center justify-center rounded-[20px] text-3xl font-extrabold"
            style={{ color: "var(--accent)", background: "rgba(34,211,238,0.10)", border: "1px solid rgba(34,211,238,0.45)", boxShadow: "0 0 24px rgba(34,211,238,0.18)" }}>
            {code}
          </span>
          <div className="min-w-0">
            <p className="mono text-xs font-bold tracking-widest" style={{ color: "var(--accent)" }}>
              PLANE {code} · SECTION 03
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold mt-1.5 leading-[1.05]" style={{ letterSpacing: "-0.03em" }}>{title}</h1>
          </div>
        </div>
        <p className="text-base leading-relaxed mt-4" style={{ color: "var(--dim)" }}>{PLANE_SCOPE[code]}</p>
        <div className="flex flex-wrap gap-2 mt-4" aria-label={`Plane ${code} components`}>
          {components.split("·").map((part) => (
            <span key={part.trim()} className="mono text-xs sm:text-sm font-bold rounded-xl px-3 py-2"
              style={{ color: "var(--accent)", background: "rgba(34,211,238,0.07)", border: "1px solid rgba(34,211,238,0.28)", boxShadow: "inset 0 1px 0 rgba(148,210,255,0.10)" }}>
              {part.trim()}
            </span>
          ))}
        </div>
        <p className="text-base leading-relaxed mt-3" style={{ color: "var(--dim)" }}>{lead}</p>
        <div aria-hidden="true" className="mt-5">
          <div className="cg-beam-strip h-[3px] rounded-full" />
          <div className="flex justify-between mt-2">
            {(["A", "B", "C"] as const).map((st) => (
              <span key={st} className="mono text-[11px] font-extrabold tracking-widest flex items-center gap-1.5"
                style={{ color: st === code ? "var(--accent)" : "var(--faint)" }}>
                <span className={`inline-block h-2 w-2 rounded-full ${st === code ? "cg-node-live" : ""}`}
                  style={{ background: st === code ? "var(--accent)" : "transparent", border: "1.5px solid rgba(103,232,249,0.55)", boxShadow: st === code ? "0 0 10px var(--accent)" : "none" }} />
                {st} {st === "A" ? "AUTHORITY" : st === "B" ? "ENFORCEMENT" : "PROOF"}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
export function Btn({ children, onClick, primary, danger, label, disabled, busy, full }: {
  children: ReactNode; onClick: () => void; primary?: boolean; danger?: boolean;
  label?: string; disabled?: boolean; busy?: boolean; full?: boolean;
}) {
  return (
    <button type="button" aria-label={label ?? (typeof children === "string" ? children : undefined)}
      onClick={onClick} disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-4 font-extrabold text-base ${full ? "w-full" : ""} ${primary ? "cg-btn-primary" : ""}`}
      style={primary
        ? { background: "linear-gradient(180deg, #4be3fa 0%, #17bcd9 100%)", color: "var(--on-accent)", border: "1px solid rgba(103,232,249,0.8)", boxShadow: "0 10px 30px rgba(34,211,238,0.30), inset 0 1px 0 rgba(255,255,255,0.45)" }
        : danger
          ? { background: "rgba(251,113,133,0.08)", color: "var(--red)", border: "1px solid rgba(251,113,133,0.55)" }
          : { background: "linear-gradient(180deg, #122036 0%, #0c1626 100%)", color: "var(--text)", border: "1px solid var(--border-bright)", boxShadow: "inset 0 1px 0 rgba(148,210,255,0.10)" }}>
      {busy && <span className="cg-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block mb-4">
      <span className="block text-sm font-bold mb-1.5" style={{ color: "var(--dim)" }}>{label}</span>
      {children}
      {hint && <span className="block text-sm mt-1.5" style={{ color: "var(--faint)" }}>{hint}</span>}
    </label>
  );
}
export function EmptyState({ text }: { text: string }) {
  return (
    <div className="cg-inset cg-empty-node px-4 pt-12 pb-5 text-center">
      <p className="text-base leading-relaxed" style={{ color: "var(--dim)" }}>{text}</p>
    </div>
  );
}
export function TechDetails({ children }: { children: ReactNode }) {
  return (
    <details className="mt-3">
      <summary className="inline-flex items-center gap-1 text-sm font-bold" style={{ color: "var(--accent)", minHeight: "2.75rem" }}>
        {"Technical detail"} <Icon d={ICONS.chevron} size={16} />
      </summary>
      <div className="mono text-xs leading-relaxed mt-2 break-all" style={{ color: "var(--faint)" }}>{children}</div>
    </details>
  );
}
export const fmtTime = (ts: number) => new Date(ts).toLocaleString();
export const short = (s: string, n = 14) => (s && s.length > n ? `${s.slice(0, n)}…` : s || "—");
export function scrollToId(id: string) {
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 420);
}



/* Living authority gate: the three planes as one visual system. A request
   enters at Authority, passes the enforcement core, and leaves as Proof.
   Traces flow continuously; the core pulses with live operational state. */
export function AuthorityGate({ operational, chainOk, evidenceCount, pending, onPlane }: {
  operational: string; chainOk: boolean; evidenceCount: number; pending: number;
  onPlane: (plane: "A" | "B" | "C") => void;
}) {
  const core = operational === "NORMAL" ? "var(--green)" : operational === "QUARANTINED" || operational === "RECOVERY" ? "var(--red)" : "var(--amber)";
  const stations: Array<{ plane: "A" | "B" | "C"; name: string; verb: string; x: number }> = [
    { plane: "A", name: "AUTHORITY", verb: "Decides", x: 52 },
    { plane: "B", name: "ENFORCEMENT", verb: "Executes", x: 180 },
    { plane: "C", name: "PROOF", verb: "Verifies", x: 308 },
  ];
  return (
    <div className="cg-gate-panel px-3 pt-4 pb-3 sm:px-5">
      <svg viewBox="0 0 360 168" className="w-full" role="img"
        aria-label={`Authority gate. Operational state ${operational}. Evidence chain ${chainOk ? "intact" : "broken"} with ${evidenceCount} records. ${pending} pending approvals.`}>
        <defs>
          <linearGradient id="cgGateBeam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.15" />
            <stop offset="50%" stopColor="#67e8f9" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        {/* gate pillars */}
        <g stroke="rgba(103,232,249,0.5)" strokeWidth="2">
          <path d="M132 150 V34 M228 150 V34" />
          <path d="M118 34 H242" strokeWidth="2.5" />
        </g>
        <g fill="#060e1b" stroke="var(--accent)" strokeWidth="1.6">
          <circle cx="132" cy="34" r="4" /><circle cx="228" cy="34" r="4" />
          <circle cx="132" cy="150" r="4" /><circle cx="228" cy="150" r="4" />
        </g>
        {/* side traces feeding the gate */}
        <g fill="none" stroke="rgba(103,232,249,0.35)" strokeWidth="1.3" className="cg-flow-slow">
          <path d="M6 128 H86 L104 110 H132" />
          <path d="M354 128 H274 L256 110 H228" />
          <path d="M6 52 H70 L92 74 H132" />
          <path d="M354 52 H290 L268 74 H228" />
        </g>
        {/* main beam through the three stations */}
        <path d="M14 92 H346" stroke="url(#cgGateBeam)" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M14 92 H346" stroke="#a5f3fc" strokeWidth="2" fill="none" className="cg-flow" strokeLinecap="round" />
        {/* enforcement core */}
        <circle cx="180" cy="92" r="34" fill="none" stroke={core} strokeWidth="1.6" className="cg-core-ring" />
        <circle cx="180" cy="92" r="34" fill="none" stroke={core} strokeWidth="1.2" className="cg-core-ring cg-core-ring-2" />
        <circle cx="180" cy="92" r="30" fill="rgba(4,10,18,0.92)" stroke={core} strokeWidth="2" />
        <circle cx="180" cy="92" r="21" fill="none" stroke="rgba(103,232,249,0.45)" strokeWidth="1.4" strokeDasharray="4 6" className="cg-flow" />
        <circle cx="180" cy="92" r="9" fill={core} className="cg-node-live" />
        <circle cx="180" cy="92" r="3.5" fill="#02141a" />
        {/* authority and proof stations */}
        <g>
          <circle cx="52" cy="92" r="17" fill="rgba(4,10,18,0.92)" stroke="var(--accent)" strokeWidth="2" />
          <circle cx="52" cy="92" r="6" fill="var(--accent)" />
          <circle cx="308" cy="92" r="17" fill="rgba(4,10,18,0.92)" stroke={chainOk ? "var(--green)" : "var(--red)"} strokeWidth="2" />
          <path d="M300 92 l6 6 l11 -12" fill="none" stroke={chainOk ? "var(--green)" : "var(--red)"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x="180" y="24" textAnchor="middle" fill="var(--accent)" fontSize="10" fontWeight="800" letterSpacing="3" fontFamily="ui-monospace, monospace">AUTHORITY GATE</text>
        <text x="180" y="146" textAnchor="middle" fill={core} fontSize="11" fontWeight="800" letterSpacing="2" fontFamily="ui-monospace, monospace">{operational}</text>
      </svg>
      <div className="grid grid-cols-3 gap-2 -mt-1">
        {stations.map((st) => (
          <button key={st.plane} type="button" onClick={() => onPlane(st.plane)}
            aria-label={`Plane ${st.plane} ${st.name}: ${st.verb}`}
            className="rounded-2xl px-2 py-2.5 text-center"
            style={{ background: "rgba(34,211,238,0.06)", border: "1px solid rgba(103,232,249,0.25)" }}>
            <span className="mono block text-[11px] sm:text-xs font-extrabold tracking-wider" style={{ color: "var(--accent)" }}>{st.plane} · {st.name}</span>
            <span className="block text-sm font-bold mt-0.5">{st.verb}</span>
          </button>
        ))}
      </div>
      <p className="mono text-center text-[11px] sm:text-xs font-bold mt-2.5" style={{ color: "var(--dim)" }}>
        <span style={{ color: chainOk ? "var(--green)" : "var(--red)" }}>{evidenceCount} evidence · chain {chainOk ? "intact" : "broken"}</span>
        {"  ·  "}
        <span style={{ color: pending ? "var(--amber)" : "var(--dim)" }}>{pending} pending approval{pending === 1 ? "" : "s"}</span>
      </p>
    </div>
  );
}
