import { useState, useMemo, useEffect, useCallback } from "react";
import { supabase } from "./supabase";

// ══════════════════════════════════════════════════════════
// CONSTANTS
// ══════════════════════════════════════════════════════════
const USER_ID = "manir_finance_2026";

const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => new Date().toISOString().split("T")[0];
const fmt = (n, d = 2) => (+n || 0).toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtDate = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const fmtShort = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "—";
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / (1000 * 60 * 60 * 24));
const isOverdue = d => d && new Date(d) < new Date();
const monthKey = d => { const dt = new Date(d); return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`; };
const MONTHS_S = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dispMonth = k => { const [y, m] = k.split("-"); return `${MONTHS_S[+m - 1]} ${y}`; };

const C = {
  income: "#22c55e", expense: "#f97316", saving: "#38bdf8",
  given: "#a78bfa", taken: "#fb7185", neutral: "#94a3b8",
  bg: "#070711", card: "rgba(255,255,255,0.03)", border: "rgba(255,255,255,0.07)",
  text: "#e2e2ef", muted: "#6b7280", accent: "#f97316"
};

const EXPENSE_CATS = ["Eat Out Food", "Food & Grocery", "Car & Fuel", "Clothing - Selina", "Clothing - Manir", "Clothing - Children", "Mortgage / Rent", "Household Purchase", "Household Staff", "House Improvement", "Mobile & Software", "Subscription", "Health & Fitness", "Cosmetics & Beauty", "Entertainment", "Holiday & Travel", "BD Family Support", "BD Investment", "Business Expense", "Education / CPD", "Charity & Donations", "Interest on Borrowing", "Loan Repayment", "Non-Essential", "Selina Personal", "Manir Personal", "Investment", "Other"];
const INCOME_CATS = ["Salary", "Business Income", "Rental Income", "Investment Return", "Freelance / Consulting", "BD Remittance Received", "Gift / Eid", "Loan Repayment Received", "Other Income"];
const SAVING_CATS = ["Emergency Fund", "Holiday Fund", "Property Deposit", "Investment Pot", "Business Reserve", "Children Education", "Other Savings"];
const RELATIONSHIPS = ["Family", "Friend", "Friend / Business", "Business Partner", "Colleague", "Acquaintance", "Other"];

const Inp = ({ label, value, onChange, type = "text", opts, placeholder, req, half }) => (
  <div style={{ marginBottom: 13, flex: half ? "1 1 45%" : "1 1 100%" }}>
    <div style={{ fontSize: 10, color: C.muted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 5 }}>{label}{req ? " *" : ""}</div>
    {opts
      ? <select value={value} onChange={e => onChange(e.target.value)} style={{ width: "100%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, padding: "9px 12px", color: C.text, fontSize: 13, fontFamily: "Georgia,serif", cursor: "pointer", outline: "none" }}>
        <option value="">Select…</option>
        {opts.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      : <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} style={{ width: "100%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, padding: "9px 12px", color: C.text, fontSize: 13, fontFamily: "Georgia,serif", outline: "none", boxSizing: "border-box" }} />
    }
  </div>
);

const Btn = ({ children, onClick, color = C.accent, outline, sm, disabled, full }) => (
  <button onClick={onClick} disabled={disabled} style={{ background: outline ? "transparent" : color, border: `1px solid ${outline ? color + "88" : color}`, color: outline ? color : "#fff", borderRadius: 8, padding: sm ? "6px 14px" : "9px 20px", fontSize: sm ? 11 : 13, fontFamily: "Georgia,serif", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? .4 : 1, transition: "all .2s", width: full ? "100%" : "auto", fontWeight: 600 }}>
    {children}
  </button>
);

const Modal = ({ title, onClose, wide, children }) => (
  <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, backdropFilter: "blur(4px)" }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div style={{ background: "#0e0e1e", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 18, padding: "28px 32px", width: "100%", maxWidth: wide ? 780 : 540, maxHeight: "92vh", overflowY: "auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: C.text }}>{title}</h2>
        <button onClick={onClose} style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: 8, width: 30, height: 30, color: C.muted, cursor: "pointer", fontSize: 16 }}>✕</button>
      </div>
      {children}
    </div>
  </div>
);

const ProgressRing = ({ pct, color, size = 56, stroke = 4 }) => {
  const r = size / 2 - stroke; const circ = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={circ} strokeDashoffset={circ * (1 - Math.min(1, pct / 100))}
        strokeLinecap="round" style={{ transition: "stroke-dashoffset .6s ease" }} />
    </svg>
  );
};

const Tag = ({ label, color }) => (
  <span style={{ fontSize: 10, background: color + "22", color, borderRadius: 20, padding: "2px 8px", fontWeight: 600, whiteSpace: "nowrap" }}>{label}</span>
);

const Spinner = () => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 0", flexDirection: "column", gap: 12 }}>
    <div style={{ width: 32, height: 32, border: "3px solid rgba(255,255,255,0.1)", borderTop: "3px solid #f97316", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
    <div style={{ fontSize: 12, color: C.muted }}>Syncing with cloud…</div>
    <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
  </div>
);

function TxForm({ onSave, onClose, initial }) {
  const [type, setType] = useState(initial?.type || "expense");
  const [date, setDate] = useState(initial?.date || today());
  const [desc, setDesc] = useState(initial?.description || "");
  const [amt, setAmt] = useState(initial?.amt || "");
  const [cat, setCat] = useState(initial?.cat || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const cats = type === "income" ? INCOME_CATS : type === "saving" ? SAVING_CATS : EXPENSE_CATS;
  const typeColor = type === "income" ? C.income : type === "saving" ? C.saving : C.expense;
  const save = () => { if (!date || !desc || !amt || !cat) return; onSave({ id: initial?.id || uid(), user_id: USER_ID, type, date, description: desc, cat, amt: +amt, notes }); onClose(); };
  return (
    <>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {[["expense", "💸 Expense"], ["income", "💰 Income"], ["saving", "🏦 Saving"]].map(([t, l]) => (
          <button key={t} onClick={() => { setType(t); setCat(""); }} style={{ flex: 1, padding: "9px 0", borderRadius: 10, border: `2px solid ${type === t ? { expense: C.expense, income: C.income, saving: C.saving }[t] : "rgba(255,255,255,0.1)"}`, background: type === t ? { expense: C.expense, income: C.income, saving: C.saving }[t] + "18" : "transparent", color: type === t ? { expense: C.expense, income: C.income, saving: C.saving }[t] : C.muted, fontSize: 12, cursor: "pointer", fontFamily: "Georgia,serif", fontWeight: 600 }}>{l}</button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Inp label="Date" type="date" value={date} onChange={setDate} req half />
        <Inp label="Amount £" type="number" value={amt} onChange={setAmt} placeholder="0.00" req half />
        <Inp label="Description" value={desc} onChange={setDesc} placeholder="e.g. Costa Coffee" req />
        <Inp label="Category" value={cat} onChange={setCat} opts={cats} req />
        <Inp label="Notes (optional)" value={notes} onChange={setNotes} placeholder="Any extra detail…" />
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 4 }}>
        <Btn outline onClick={onClose} color={C.muted}>Cancel</Btn>
        <Btn onClick={save} color={typeColor} disabled={!date || !desc || !amt || !cat}>{initial ? "Update" : "Save"} {type.charAt(0).toUpperCase() + type.slice(1)}</Btn>
      </div>
    </>
  );
}

function PersonalLoanForm({ initial, onSave, onClose }) {
  const [dir, setDir] = useState(initial?.direction || "given");
  const [borrower, setBorrower] = useState(initial?.borrower || "");
  const [rel, setRel] = useState(initial?.relationship || "");
  const [purpose, setPurpose] = useState(initial?.purpose || "");
  const [principal, setPrincipal] = useState(initial?.principal || "");
  const [date, setDate] = useState(initial?.date || today());
  const [rate, setRate] = useState(initial?.agreed_rate || "0");
  const [months, setMonths] = useState(initial?.agreed_term_months || "12");
  const [due, setDue] = useState(initial?.due_date || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [repayments, setRepayments] = useState(initial?.repayments || []);
  const [pmtAmt, setPmtAmt] = useState("");
  const [pmtDate, setPmtDate] = useState(today());
  const [pmtNote, setPmtNote] = useState("");
  const totalRepaid = repayments.reduce((s, r) => s + r.amt, 0);
  const balance = (+principal || 0) - totalRepaid;
  const pct = principal > 0 ? (totalRepaid / +principal) * 100 : 0;
  const color = dir === "given" ? C.given : C.taken;
  const addRepayment = () => { if (!pmtAmt || +pmtAmt <= 0) return; setRepayments(p => [...p, { id: uid(), loan_id: initial?.id || "", user_id: USER_ID, date: pmtDate, amt: +pmtAmt, note: pmtNote }]); setPmtAmt(""); setPmtNote(""); };
  const save = () => { if (!borrower || !principal) return; onSave({ id: initial?.id || uid(), user_id: USER_ID, direction: dir, borrower, relationship: rel, purpose, principal: +principal, date, agreed_rate: +rate, agreed_term_months: +months, due_date: due, notes, repayments, status: balance <= 0 ? "settled" : "active" }); onClose(); };
  return (
    <>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {[["given", "💸 Money I Lent Out"], ["taken", "💰 Money I Borrowed"]].map(([v, l]) => (
          <button key={v} onClick={() => setDir(v)} style={{ flex: 1, padding: "10px 0", borderRadius: 10, border: `2px solid ${dir === v ? (v === "given" ? C.given : C.taken) : "rgba(255,255,255,0.1)"}`, background: dir === v ? (v === "given" ? C.given : C.taken) + "18" : "transparent", color: dir === v ? (v === "given" ? C.given : C.taken) : C.muted, fontSize: 12, cursor: "pointer", fontFamily: "Georgia,serif", fontWeight: 600 }}>{l}</button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Inp label={dir === "given" ? "Borrower Name" : "Lender Name"} value={borrower} onChange={setBorrower} placeholder="e.g. Raihan Munshi" req half />
        <Inp label="Relationship" value={rel} onChange={setRel} opts={RELATIONSHIPS} half />
        <Inp label="Loan Amount (£)" type="number" value={principal} onChange={setPrincipal} placeholder="5000" req half />
        <Inp label="Loan Date" type="date" value={date} onChange={setDate} half />
        <Inp label="Interest Rate % (0 = interest-free)" type="number" value={rate} onChange={setRate} placeholder="0" half />
        <Inp label="Agreed Term (months)" type="number" value={months} onChange={setMonths} placeholder="12" half />
        <Inp label="Due / Expected Repayment Date" type="date" value={due} onChange={setDue} half />
        <Inp label="Purpose" value={purpose} onChange={setPurpose} placeholder="e.g. Business startup" />
        <Inp label="Internal Notes" value={notes} onChange={setNotes} placeholder="Private notes…" />
      </div>
      {initial && (
        <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ fontSize: 11, color: C.muted, letterSpacing: 2, textTransform: "uppercase" }}>Repayment Log</div>
            <div style={{ fontSize: 13, color, fontWeight: 700 }}>{pct.toFixed(1)}% repaid</div>
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div style={{ flex: "1 1 100px" }}><Inp label="Date" type="date" value={pmtDate} onChange={setPmtDate} /></div>
            <div style={{ flex: "1 1 100px" }}><Inp label="Amount £" type="number" value={pmtAmt} onChange={setPmtAmt} placeholder="200" /></div>
            <div style={{ flex: "2 1 150px" }}><Inp label="Note" value={pmtNote} onChange={setPmtNote} placeholder="e.g. Bank transfer" /></div>
            <div style={{ marginBottom: 13 }}><Btn onClick={addRepayment} color={color} sm>+ Add</Btn></div>
          </div>
          {repayments.length > 0 && (
            <div style={{ display: "grid", gap: 4, maxHeight: 180, overflowY: "auto" }}>
              {[...repayments].sort((a, b) => new Date(b.date) - new Date(a.date)).map(r => (
                <div key={r.id} style={{ display: "grid", gridTemplateColumns: "90px 1fr 80px 30px", gap: 8, alignItems: "center", padding: "6px 8px", background: "rgba(255,255,255,0.03)", borderRadius: 6 }}>
                  <div style={{ fontSize: 11, color: C.muted }}>{fmtShort(r.date)}</div>
                  <div style={{ fontSize: 11, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.note || "Payment"}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color, textAlign: "right" }}>£{fmt(r.amt)}</div>
                  <button onClick={() => setRepayments(p => p.filter(x => x.id !== r.id))} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 13 }}>×</button>
                </div>
              ))}
            </div>
          )}
          <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", marginTop: 10, paddingTop: 10, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            {[["Original", `£${fmt(+principal || 0)}`, C.neutral], ["Repaid", `£${fmt(totalRepaid)}`, C.income], ["Remaining", `£${fmt(Math.max(0, balance))}`, color]].map(([l, v, c]) => (
              <div key={l} style={{ textAlign: "center" }}><div style={{ fontSize: 10, color: C.muted }}>{l}</div><div style={{ fontSize: 15, fontWeight: 700, color: c }}>{v}</div></div>
            ))}
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn outline onClick={onClose} color={C.muted}>Cancel</Btn>
        <Btn onClick={save} color={color} disabled={!borrower || !principal}>{initial ? "Update" : "Add"} {dir === "given" ? "Loan Given" : "Loan Taken"}</Btn>
      </div>
    </>
  );
}

function QuickRepayModal({ loan, onSave, onClose }) {
  const [amt, setAmt] = useState("");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const totalRepaid = (loan.repayments || []).reduce((s, r) => s + r.amt, 0);
  const remaining = loan.principal - totalRepaid;
  const color = loan.direction === "given" ? C.given : C.taken;
  const save = () => {
    if (!amt || +amt <= 0) return;
    const newRepayment = { id: uid(), loan_id: loan.id, user_id: USER_ID, date, amt: +amt, note };
    const updatedRepayments = [...(loan.repayments || []), newRepayment];
    const newRepaid = totalRepaid + (+amt);
    const updated = { ...loan, repayments: updatedRepayments, status: newRepaid >= loan.principal ? "settled" : "active" };
    onSave(updated, newRepayment); onClose();
  };
  return (
    <div style={{ minWidth: 320 }}>
      <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 12, padding: "14px 16px", marginBottom: 20 }}>
        <div style={{ fontSize: 12, color: C.muted, marginBottom: 4 }}>{loan.direction === "given" ? "Lent to" : "Borrowed from"}</div>
        <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>{loan.borrower}</div>
        <div style={{ display: "flex", gap: 20, marginTop: 10 }}>
          <div><div style={{ fontSize: 10, color: C.muted }}>Original</div><div style={{ fontSize: 14, fontWeight: 700, color: C.neutral }}>£{fmt(loan.principal)}</div></div>
          <div><div style={{ fontSize: 10, color: C.muted }}>Repaid</div><div style={{ fontSize: 14, fontWeight: 700, color: C.income }}>£{fmt(totalRepaid)}</div></div>
          <div><div style={{ fontSize: 10, color: C.muted }}>Remaining</div><div style={{ fontSize: 14, fontWeight: 700, color }}>£{fmt(Math.max(0, remaining))}</div></div>
        </div>
        <div style={{ height: 6, background: "rgba(255,255,255,0.08)", borderRadius: 3, marginTop: 10 }}>
          <div style={{ height: "100%", width: `${Math.min(100, (totalRepaid / loan.principal) * 100)}%`, background: `linear-gradient(90deg,${color},${C.income})`, borderRadius: 3 }} />
        </div>
      </div>
      <Inp label="Repayment Amount £" type="number" value={amt} onChange={setAmt} placeholder="200.00" req />
      <Inp label="Date" type="date" value={date} onChange={setDate} />
      <Inp label="Note / Reference" value={note} onChange={setNote} placeholder="e.g. Bank transfer" />
      {+amt > 0 && <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontSize: 12, color: C.muted }}>After this: <span style={{ color: C.income, fontWeight: 700 }}>£{fmt(Math.max(0, remaining - +amt))}</span> remaining ({(((totalRepaid + (+amt)) / loan.principal) * 100).toFixed(1)}% repaid)</div>}
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn outline onClick={onClose} color={C.muted}>Cancel</Btn>
        <Btn onClick={save} color={color} disabled={!amt || +amt <= 0}>Record Payment</Btn>
      </div>
    </div>
  );
}

function PersonalLoansView({ loans, onUpdate, onAdd, onDelete, setQuickRepay }) {
  const [filter, setFilter] = useState("all");
  const filtered = loans.filter(l => {
    if (filter === "given") return l.direction === "given";
    if (filter === "taken") return l.direction === "taken";
    if (filter === "settled") return l.status === "settled";
    if (filter === "overdue") { const r = (l.repayments || []).reduce((s, x) => s + x.amt, 0); return l.status !== "settled" && l.due_date && isOverdue(l.due_date) && r < l.principal; }
    return true;
  });
  const totalGiven = loans.filter(l => l.direction === "given").reduce((s, l) => s + l.principal, 0);
  const totalGivenRepaid = loans.filter(l => l.direction === "given").reduce((s, l) => s + (l.repayments || []).reduce((ss, r) => ss + r.amt, 0), 0);
  const totalTaken = loans.filter(l => l.direction === "taken").reduce((s, l) => s + l.principal, 0);
  const totalTakenRepaid = loans.filter(l => l.direction === "taken").reduce((s, l) => s + (l.repayments || []).reduce((ss, r) => ss + r.amt, 0), 0);
  const overdueCount = loans.filter(l => { const r = (l.repayments || []).reduce((s, x) => s + x.amt, 0); return l.status !== "settled" && l.due_date && isOverdue(l.due_date) && r < l.principal; }).length;
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 12, marginBottom: 24 }}>
        {[
          { l: "Total Lent Out", v: totalGiven, sub: `£${fmt(totalGivenRepaid)} returned`, c: C.given, icon: "💸" },
          { l: "Still Owed to Me", v: totalGiven - totalGivenRepaid, sub: `${loans.filter(l => l.direction === "given" && l.status !== "settled").length} active`, c: C.given, icon: "⏳" },
          { l: "Total Borrowed", v: totalTaken, sub: `£${fmt(totalTakenRepaid)} repaid`, c: C.taken, icon: "💰" },
          { l: "I Still Owe", v: totalTaken - totalTakenRepaid, sub: `${loans.filter(l => l.direction === "taken" && l.status !== "settled").length} active`, c: C.taken, icon: "📤" },
          { l: "Overdue", v: overdueCount, sub: "Need attention", c: "#ef4444", icon: "🚨", count: true },
        ].map((s, i) => (
          <div key={i} style={{ background: C.card, border: `1px solid ${s.c}33`, borderRadius: 14, padding: "14px 18px" }}>
            <div style={{ fontSize: 10, color: C.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 5 }}>{s.icon} {s.l}</div>
            <div style={{ fontSize: s.count ? 28 : 20, fontWeight: 700, color: s.c }}>{s.count ? s.v : `£${fmt(s.v)}`}</div>
            <div style={{ fontSize: 10, color: C.muted, marginTop: 3 }}>{s.sub}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 6, marginBottom: 20, flexWrap: "wrap", alignItems: "center" }}>
        {[["all", "All"], ["given", "💸 I Lent"], ["taken", "💰 I Borrowed"], ["overdue", "🚨 Overdue"], ["settled", "✅ Settled"]].map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} style={{ padding: "6px 14px", borderRadius: 20, border: `1px solid ${filter === v ? C.accent : "rgba(255,255,255,0.1)"}`, background: filter === v ? "rgba(249,115,22,0.15)" : "transparent", color: filter === v ? C.accent : C.muted, fontSize: 11, cursor: "pointer", fontFamily: "Georgia,serif" }}>{l}</button>
        ))}
        <div style={{ marginLeft: "auto" }}><Btn onClick={onAdd} color={C.given} sm>+ Add Loan</Btn></div>
      </div>
      {filtered.length === 0 && <div style={{ textAlign: "center", padding: "40px 0", color: C.muted }}>No loans here. Click "+ Add Loan" to get started.</div>}
      <div style={{ display: "grid", gap: 16 }}>
        {filtered.map(loan => {
          const repayments = loan.repayments || [];
          const totalRepaid = repayments.reduce((s, r) => s + r.amt, 0);
          const remaining = Math.max(0, loan.principal - totalRepaid);
          const pct = Math.min(100, (totalRepaid / loan.principal) * 100);
          const color = loan.direction === "given" ? C.given : C.taken;
          const overdue = loan.status !== "settled" && loan.due_date && isOverdue(loan.due_date) && remaining > 0;
          const daysLeft = loan.due_date ? daysBetween(today(), loan.due_date) : null;
          const avgMonthly = repayments.length > 0 ? totalRepaid / Math.max(1, Math.ceil(daysBetween(loan.date, today()) / 30)) : 0;
          const estMonths = avgMonthly > 0 ? Math.ceil(remaining / avgMonthly) : null;
          return (
            <div key={loan.id} style={{ background: "rgba(255,255,255,0.025)", border: `1px solid ${overdue ? "rgba(239,68,68,0.4)" : color + "33"}`, borderRadius: 16, padding: "20px 24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
                <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                  <ProgressRing pct={pct} color={loan.status === "settled" ? C.income : color} size={52} stroke={4} />
                  <div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 3 }}>
                      <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>{loan.borrower}</div>
                      <Tag label={loan.direction === "given" ? "Lent Out" : "Borrowed"} color={color} />
                      {loan.status === "settled" && <Tag label="✅ Settled" color={C.income} />}
                      {overdue && <Tag label="🚨 Overdue" color="#ef4444" />}
                      {loan.relationship && <Tag label={loan.relationship} color={C.neutral} />}
                    </div>
                    <div style={{ fontSize: 11, color: C.muted }}>{loan.purpose || "No purpose noted"}</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {loan.status !== "settled" && <Btn onClick={() => setQuickRepay(loan)} color={color} sm>💳 Record Payment</Btn>}
                  <button onClick={() => onUpdate(loan)} style={{ background: "rgba(255,255,255,0.06)", border: "none", borderRadius: 8, padding: "6px 12px", color: C.muted, cursor: "pointer", fontSize: 11, fontFamily: "Georgia,serif" }}>✏️ Edit</button>
                  <button onClick={() => onDelete(loan.id)} style={{ background: "rgba(239,68,68,0.1)", border: "none", borderRadius: 8, padding: "6px 10px", color: "#ef4444", cursor: "pointer" }}>🗑</button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(120px,1fr))", gap: 14, marginBottom: 14 }}>
                {[["Original", `£${fmt(loan.principal)}`, C.neutral], ["Repaid", `£${fmt(totalRepaid)}`, C.income], ["Remaining", `£${fmt(remaining)}`, loan.status === "settled" ? C.income : color], ["Progress", `${pct.toFixed(1)}%`, color], ...(loan.agreed_rate > 0 ? [["Interest Rate", `${loan.agreed_rate}%`, C.taken]] : []), ...(loan.due_date ? [[overdue ? "⚠️ Was Due" : "Due Date", fmtDate(loan.due_date), overdue ? "#ef4444" : C.muted]] : [])].map(([l, v, c]) => (
                  <div key={l}><div style={{ fontSize: 9, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 3 }}>{l}</div><div style={{ fontSize: 14, fontWeight: 700, color: c }}>{v}</div></div>
                ))}
              </div>
              <div style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: C.muted, marginBottom: 5 }}>
                  <span>Repayment progress</span><span>{pct.toFixed(1)}% · £{fmt(totalRepaid)} of £{fmt(loan.principal)}</span>
                </div>
                <div style={{ height: 8, background: "rgba(255,255,255,0.06)", borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${pct}%`, background: loan.status === "settled" ? `linear-gradient(90deg,${C.income},#86efac)` : overdue ? `linear-gradient(90deg,#ef4444,${color})` : `linear-gradient(90deg,${color},${C.income})`, borderRadius: 4, transition: "width .6s ease", minWidth: pct > 0 ? 8 : 0 }} />
                </div>
                {loan.status !== "settled" && daysLeft !== null && <div style={{ fontSize: 10, color: overdue ? "#ef4444" : daysLeft < 30 ? "#f59e0b" : C.muted, marginTop: 5 }}>{overdue ? `${Math.abs(daysLeft)} days overdue` : `${daysLeft} days until due`}{estMonths && !overdue ? ` · At current rate: ~${estMonths} months to full repayment` : ""}</div>}
              </div>
              {repayments.length > 0 && (
                <details style={{ marginTop: 8 }}>
                  <summary style={{ fontSize: 11, color: C.muted, cursor: "pointer", padding: "6px 0" }}>📋 {repayments.length} payment{repayments.length !== 1 ? "s" : ""} · £{fmt(totalRepaid)} total</summary>
                  <div style={{ marginTop: 10, display: "grid", gap: 4, maxHeight: 200, overflowY: "auto" }}>
                    {[...repayments].sort((a, b) => new Date(b.date) - new Date(a.date)).map((r, i) => {
                      const sorted = [...repayments].sort((a, b) => new Date(a.date) - new Date(b.date));
                      const idx = sorted.findIndex(x => x.id === r.id);
                      const runningTotal = sorted.slice(0, idx + 1).reduce((s, x) => s + x.amt, 0);
                      return (
                        <div key={r.id} style={{ display: "grid", gridTemplateColumns: "90px 1fr 80px 80px", gap: 8, alignItems: "center", padding: "7px 10px", background: "rgba(255,255,255,0.03)", borderRadius: 6, borderLeft: `3px solid ${color}` }}>
                          <div style={{ fontSize: 10, color: C.muted }}>{fmtShort(r.date)}</div>
                          <div style={{ fontSize: 11, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.note || "Payment"}</div>
                          <div style={{ fontSize: 12, fontWeight: 700, color, textAlign: "right" }}>£{fmt(r.amt)}</div>
                          <div style={{ fontSize: 10, color: C.muted, textAlign: "right" }}>{((runningTotal / loan.principal) * 100).toFixed(0)}% done</div>
                        </div>
                      );
                    })}
                  </div>
                </details>
              )}
              {loan.notes && <div style={{ marginTop: 8, fontSize: 11, color: C.muted, fontStyle: "italic" }}>📝 {loan.notes}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TxList({ transactions, onEdit, onDelete, filterType }) {
  const [search, setSearch] = useState("");
  const [catF, setCatF] = useState("");
  const [monF, setMonF] = useState("");
  const [sort, setSort] = useState("date-desc");
  const allMonths = [...new Set(transactions.map(t => monthKey(t.date)))].sort().reverse();
  const allCats = [...new Set(transactions.filter(t => !filterType || t.type === filterType).map(t => t.cat))].sort();
  let filtered = transactions.filter(t => !filterType || t.type === filterType);
  if (search) filtered = filtered.filter(t => (t.description || "").toLowerCase().includes(search.toLowerCase()) || t.cat.toLowerCase().includes(search.toLowerCase()) || (t.notes || "").toLowerCase().includes(search.toLowerCase()));
  if (catF) filtered = filtered.filter(t => t.cat === catF);
  if (monF) filtered = filtered.filter(t => monthKey(t.date) === monF);
  if (sort === "date-desc") filtered = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));
  else if (sort === "date-asc") filtered = [...filtered].sort((a, b) => new Date(a.date) - new Date(b.date));
  else if (sort === "amt-desc") filtered = [...filtered].sort((a, b) => b.amt - a.amt);
  else if (sort === "amt-asc") filtered = [...filtered].sort((a, b) => a.amt - b.amt);
  const total = filtered.reduce((s, t) => s + t.amt, 0);
  const colMap = { income: C.income, saving: C.saving, expense: C.expense };
  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Search…" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 14px", color: C.text, fontSize: 13, fontFamily: "Georgia,serif", width: 200, outline: "none" }} />
        <select value={catF} onChange={e => setCatF(e.target.value)} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: C.text, fontSize: 12, fontFamily: "Georgia,serif", cursor: "pointer" }}>
          <option value="">All Categories</option>{allCats.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={monF} onChange={e => setMonF(e.target.value)} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: C.text, fontSize: 12, fontFamily: "Georgia,serif", cursor: "pointer" }}>
          <option value="">All Months</option>{allMonths.map(m => <option key={m} value={m}>{dispMonth(m)}</option>)}
        </select>
        <select value={sort} onChange={e => setSort(e.target.value)} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "8px 12px", color: C.text, fontSize: 12, fontFamily: "Georgia,serif", cursor: "pointer" }}>
          {[["date-desc", "Newest"], ["date-asc", "Oldest"], ["amt-desc", "Highest"], ["amt-asc", "Lowest"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <div style={{ marginLeft: "auto", fontSize: 12, color: C.muted }}>{filtered.length} records · <span style={{ color: C.accent, fontWeight: 600 }}>£{fmt(total)}</span></div>
      </div>
      {filtered.length === 0 && <div style={{ textAlign: "center", padding: "40px 0", color: C.muted }}>No records found. Add your first entry!</div>}
      <div style={{ display: "grid", gap: 3 }}>
        {filtered.map((t, i) => {
          const c = colMap[t.type] || C.neutral;
          return (
            <div key={t.id} style={{ display: "grid", gridTemplateColumns: "85px 1fr 150px 95px 70px", alignItems: "center", gap: 10, padding: "9px 12px", background: i % 2 === 0 ? "rgba(255,255,255,0.02)" : "transparent", borderRadius: 7 }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.04)"}
              onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "rgba(255,255,255,0.02)" : "transparent"}>
              <div style={{ fontSize: 10, color: "#4b5563", fontFamily: "monospace" }}>{fmtShort(t.date)}</div>
              <div><div style={{ fontSize: 12, color: "#c4c4d4", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.description}</div>{t.notes && <div style={{ fontSize: 10, color: "#4b5563" }}>{t.notes}</div>}</div>
              <Tag label={t.cat} color={c} />
              <div style={{ fontSize: 13, fontWeight: 700, color: c, textAlign: "right" }}>{t.type === "expense" ? "-" : "+"} £{fmt(t.amt)}</div>
              <div style={{ display: "flex", gap: 5, justifyContent: "flex-end" }}>
                <button onClick={() => onEdit(t)} style={{ background: "rgba(255,255,255,0.05)", border: "none", borderRadius: 5, padding: "3px 7px", color: C.muted, cursor: "pointer", fontSize: 12 }}>✏️</button>
                <button onClick={() => onDelete(t.id)} style={{ background: "rgba(239,68,68,0.1)", border: "none", borderRadius: 5, padding: "3px 7px", color: "#ef4444", cursor: "pointer", fontSize: 12 }}>🗑</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Dashboard({ transactions, loans, setQuickRepay, setTab }) {
  const now = new Date();
  const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const totalInc = transactions.filter(t => t.type === "income").reduce((s, t) => s + t.amt, 0);
  const totalExp = transactions.filter(t => t.type === "expense").reduce((s, t) => s + t.amt, 0);
  const totalSav = transactions.filter(t => t.type === "saving").reduce((s, t) => s + t.amt, 0);
  const mInc = transactions.filter(t => t.type === "income" && monthKey(t.date) === curMonth).reduce((s, t) => s + t.amt, 0);
  const mExp = transactions.filter(t => t.type === "expense" && monthKey(t.date) === curMonth).reduce((s, t) => s + t.amt, 0);
  const mSav = transactions.filter(t => t.type === "saving" && monthKey(t.date) === curMonth).reduce((s, t) => s + t.amt, 0);
  const givenLoans = loans.filter(l => l.direction === "given" && l.status !== "settled");
  const takenLoans = loans.filter(l => l.direction === "taken" && l.status !== "settled");
  const totalOwedToMe = givenLoans.reduce((s, l) => s + (l.principal - (l.repayments || []).reduce((ss, r) => ss + r.amt, 0)), 0);
  const totalIOwe = takenLoans.reduce((s, l) => s + (l.principal - (l.repayments || []).reduce((ss, r) => ss + r.amt, 0)), 0);
  const overdueLoans = loans.filter(l => { const r = (l.repayments || []).reduce((s, x) => s + x.amt, 0); return l.status !== "settled" && l.due_date && isOverdue(l.due_date) && r < l.principal; });
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; });
  const mData = months.map(mk => ({ label: dispMonth(mk).split(" ")[0], income: transactions.filter(t => t.type === "income" && monthKey(t.date) === mk).reduce((s, t) => s + t.amt, 0), expense: transactions.filter(t => t.type === "expense" && monthKey(t.date) === mk).reduce((s, t) => s + t.amt, 0), saving: transactions.filter(t => t.type === "saving" && monthKey(t.date) === mk).reduce((s, t) => s + t.amt, 0) }));
  const maxB = Math.max(1, ...mData.flatMap(m => [m.income, m.expense]));
  const expCats = {};
  transactions.filter(t => t.type === "expense").forEach(t => { expCats[t.cat] = (expCats[t.cat] || 0) + t.amt; });
  const topCats = Object.entries(expCats).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return (
    <div>
      {overdueLoans.length > 0 && (
        <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 12, padding: "14px 20px", marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <div><div style={{ fontSize: 13, fontWeight: 700, color: "#ef4444" }}>🚨 {overdueLoans.length} overdue loan{overdueLoans.length > 1 ? "s" : ""}</div><div style={{ fontSize: 11, color: C.muted }}>{overdueLoans.map(l => l.borrower).join(", ")}</div></div>
          <Btn onClick={() => setTab("personalLoans")} color="#ef4444" sm>View Loans</Btn>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(160px,1fr))", gap: 12, marginBottom: 24 }}>
        {[
          { l: "Total Income", v: totalInc, c: C.income, icon: "💰", sub: `${transactions.filter(t => t.type === "income").length} entries` },
          { l: "Total Expenses", v: totalExp, c: C.expense, icon: "💸", sub: `${transactions.filter(t => t.type === "expense").length} entries` },
          { l: "Total Savings", v: totalSav, c: C.saving, icon: "🏦", sub: `${transactions.filter(t => t.type === "saving").length} entries` },
          { l: "Owed To Me", v: totalOwedToMe, c: C.given, icon: "📥", sub: `${givenLoans.length} active` },
          { l: "I Owe", v: totalIOwe, c: C.taken, icon: "📤", sub: `${takenLoans.length} active` },
          { l: "Net Position", v: Math.abs(totalInc - totalExp + totalOwedToMe - totalIOwe), c: totalInc - totalExp >= 0 ? C.income : C.expense, icon: "📊", sub: "Income − Expense" },
        ].map((s, i) => (
          <div key={i} style={{ background: C.card, border: `1px solid ${s.c}33`, borderRadius: 14, padding: "14px 18px" }}>
            <div style={{ fontSize: 10, color: C.muted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 5 }}>{s.icon} {s.l}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: s.c }}>£{fmt(Math.abs(s.v))}</div>
            <div style={{ fontSize: 10, color: C.muted, marginTop: 3 }}>{s.sub}</div>
          </div>
        ))}
      </div>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "20px 24px", marginBottom: 20 }}>
        <div style={{ fontSize: 10, color: C.muted, letterSpacing: 3, textTransform: "uppercase", marginBottom: 14 }}>This Month — {dispMonth(curMonth)}</div>
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginBottom: 14 }}>
          {[["Income", mInc, C.income], ["Expenses", mExp, C.expense], ["Savings", mSav, C.saving], ["Net", mInc - mExp - mSav, mInc - mExp - mSav >= 0 ? C.income : C.expense]].map(([l, v, c]) => (
            <div key={l}><div style={{ fontSize: 10, color: C.muted }}>{l}</div><div style={{ fontSize: 19, fontWeight: 700, color: c }}>£{fmt(Math.abs(v))}</div></div>
          ))}
        </div>
        {mInc > 0 && <><div style={{ fontSize: 10, color: C.muted, marginBottom: 5 }}>Spending: {Math.round((mExp / mInc) * 100)}% · Saving: {Math.round((mSav / mInc) * 100)}%</div><div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 3, display: "flex", overflow: "hidden" }}><div style={{ height: "100%", width: `${Math.min(100, (mExp / mInc) * 100)}%`, background: C.expense }} /><div style={{ height: "100%", width: `${Math.min(100, (mSav / mInc) * 100)}%`, background: C.saving }} /></div></>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "3fr 2fr", gap: 16, marginBottom: 20 }}>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "20px 24px" }}>
          <div style={{ fontSize: 10, color: C.muted, letterSpacing: 3, textTransform: "uppercase", marginBottom: 16 }}>6-Month Overview</div>
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end", height: 120 }}>
            {mData.map((m, i) => (
              <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                <div style={{ width: "100%", display: "flex", gap: 2, alignItems: "flex-end", height: 100 }}>
                  {[["income", C.income], ["expense", C.expense], ["saving", C.saving]].map(([k, col]) => (
                    <div key={k} title={`£${fmt(m[k])}`} style={{ flex: 1, height: `${(m[k] / maxB) * 100}%`, minHeight: m[k] > 0 ? 3 : 0, background: col, borderRadius: "2px 2px 0 0", opacity: .9 }} />
                  ))}
                </div>
                <div style={{ fontSize: 9, color: "#374151" }}>{m.label}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 14, marginTop: 8 }}>
            {[["Income", C.income], ["Expense", C.expense], ["Saving", C.saving]].map(([l, c]) => (
              <div key={l} style={{ display: "flex", gap: 5, alignItems: "center", fontSize: 10, color: C.muted }}><div style={{ width: 8, height: 8, borderRadius: 1, background: c }} />{l}</div>
            ))}
          </div>
        </div>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "20px 24px" }}>
          <div style={{ fontSize: 10, color: C.muted, letterSpacing: 3, textTransform: "uppercase", marginBottom: 14 }}>Top Expenses</div>
          {topCats.length === 0 && <div style={{ color: C.muted, fontSize: 12 }}>No data yet</div>}
          {topCats.map(([cat, total]) => (
            <div key={cat} style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}><span style={{ fontSize: 11, color: "#c4c4d4", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "65%" }}>{cat}</span><span style={{ fontSize: 11, fontWeight: 700, color: C.expense }}>£{fmt(total)}</span></div>
              <div style={{ height: 3, background: "rgba(255,255,255,0.06)", borderRadius: 2 }}><div style={{ height: "100%", width: `${(total / (topCats[0]?.[1] || 1)) * 100}%`, background: C.expense, borderRadius: 2, opacity: 0.7 }} /></div>
            </div>
          ))}
        </div>
      </div>
      {loans.filter(l => l.status !== "settled").length > 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "20px 24px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ fontSize: 10, color: C.muted, letterSpacing: 3, textTransform: "uppercase" }}>Personal Loans — Active</div>
            <Btn onClick={() => setTab("personalLoans")} outline color={C.muted} sm>View All →</Btn>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            {loans.filter(l => l.status !== "settled").slice(0, 5).map(loan => {
              const repaid = (loan.repayments || []).reduce((s, r) => s + r.amt, 0);
              const remaining = loan.principal - repaid;
              const pct = Math.min(100, (repaid / loan.principal) * 100);
              const color = loan.direction === "given" ? C.given : C.taken;
              const overdue = loan.due_date && isOverdue(loan.due_date) && remaining > 0;
              return (
                <div key={loan.id} style={{ display: "grid", gridTemplateColumns: "1fr 120px 120px 100px 110px", alignItems: "center", gap: 12, padding: "10px 14px", background: "rgba(255,255,255,0.02)", borderRadius: 10, border: `1px solid ${overdue ? "rgba(239,68,68,0.3)" : color + "22"}` }}>
                  <div><div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{loan.borrower}</div><div style={{ display: "flex", gap: 6, marginTop: 2 }}><Tag label={loan.direction === "given" ? "Lent" : "Borrowed"} color={color} />{overdue && <Tag label="Overdue" color="#ef4444" />}</div></div>
                  <div><div style={{ fontSize: 10, color: C.muted }}>Remaining</div><div style={{ fontSize: 14, fontWeight: 700, color }}>£{fmt(Math.max(0, remaining))}</div></div>
                  <div><div style={{ fontSize: 10, color: C.muted, marginBottom: 4 }}>{pct.toFixed(0)}% repaid</div><div style={{ height: 5, background: "rgba(255,255,255,0.06)", borderRadius: 3 }}><div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 3 }} /></div></div>
                  <div style={{ fontSize: 11, color: overdue ? "#ef4444" : C.muted }}>{loan.due_date ? fmtDate(loan.due_date) : "No due date"}</div>
                  <div style={{ textAlign: "right" }}><Btn onClick={() => setQuickRepay(loan)} color={color} sm>💳 Payment</Btn></div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function AffordabilityCalc() {
  const [mode, setMode] = useState("mortgage");
  const [income1, setIncome1] = useState("85000");
  const [income2, setIncome2] = useState("");
  const [otherIncome, setOtherIncome] = useState("");
  const [propPrice, setPropPrice] = useState("");
  const [deposit, setDeposit] = useState("");
  const [mortgageRate, setMortgageRate] = useState("4.5");
  const [mortgageTerm, setMortgageTerm] = useState("25");
  const [existingMortgage, setExistingMortgage] = useState("2500");
  const [carFinance, setCarFinance] = useState("");
  const [creditCards, setCreditCards] = useState("");
  const [otherLoans, setOtherLoans] = useState("");
  const [childcare, setChildcare] = useState("");
  const [propValue, setPropValue] = useState("");
  const [expectedRent, setExpectedRent] = useState("");
  const [btlDeposit, setBtlDeposit] = useState("25");
  const [btlRate, setBtlRate] = useState("5.0");
  const [btlTerm, setBtlTerm] = useState("25");
  const [voidPeriod, setVoidPeriod] = useState("4");
  const [mgmtFee, setMgmtFee] = useState("10");
  const [maintenance, setMaintenance] = useState("1");
  const [investAmt, setInvestAmt] = useState("");
  const [investRate, setInvestRate] = useState("7");
  const [investYears, setInvestYears] = useState("10");
  const gross = (+income1 || 0) + (+income2 || 0) + (+otherIncome || 0);
  const netMonthly = gross * 0.68 / 12;
  const commitments = (+existingMortgage || 0) + (+carFinance || 0) + (+creditCards || 0) + (+otherLoans || 0) + (+childcare || 0);
  const loanAmt = (+propPrice || 0) - (+deposit || 0);
  const mRate = (+mortgageRate || 0) / 100 / 12;
  const mPmts = (+mortgageTerm || 0) * 12;
  const monthlyMortgage = loanAmt && mRate ? loanAmt * (mRate * Math.pow(1 + mRate, mPmts)) / (Math.pow(1 + mRate, mPmts) - 1) : 0;
  const ltv = propPrice ? ((loanAmt / (+propPrice)) * 100) : 0;
  const dti = gross > 0 ? ((commitments + monthlyMortgage) * 12 / gross) * 100 : 0;
  const multiple = gross > 0 ? loanAmt / gross : 0;
  const stressRate = (+mortgageRate || 0) + 3;
  const sMRate = stressRate / 100 / 12;
  const stressedPmt = loanAmt && sMRate ? loanAmt * (sMRate * Math.pow(1 + sMRate, mPmts)) / (Math.pow(1 + sMRate, mPmts) - 1) : 0;
  const disposable = netMonthly - commitments - monthlyMortgage;
  const btlLoan = (+propValue || 0) * (1 - (+btlDeposit || 25) / 100);
  const btlMRate = (+btlRate || 0) / 100 / 12;
  const btlPmts = (+btlTerm || 0) * 12;
  const btlMonthly = btlLoan && btlMRate ? btlLoan * (btlMRate * Math.pow(1 + btlMRate, btlPmts)) / (Math.pow(1 + btlMRate, btlPmts) - 1) : 0;
  const monthlyRent = +expectedRent || 0;
  const annualRent = monthlyRent * (12 - +voidPeriod || 0);
  const annualProfit = annualRent - (annualRent * (+mgmtFee || 0) / 100) - ((+propValue || 0) * (+maintenance || 0) / 100) - (btlMonthly * 12);
  const grossYield = propValue ? (annualRent / (+propValue) * 100) : 0;
  const netYield = propValue ? (annualProfit / (+propValue) * 100) : 0;
  const icr = btlMonthly > 0 ? ((monthlyRent * (1 - (+voidPeriod || 0) / 12)) / btlMonthly) : 0;
  const Score = ({ label, pass, detail }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: pass ? "rgba(34,197,94,0.06)" : "rgba(239,68,68,0.06)", borderRadius: 8, border: `1px solid ${pass ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"}`, marginBottom: 8 }}>
      <div><div style={{ fontSize: 12, color: C.text, fontWeight: 600 }}>{label}</div>{detail && <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{detail}</div>}</div>
      <div style={{ fontSize: 18 }}>{pass ? "✅" : "❌"}</div>
    </div>
  );
  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
        {[["mortgage", "🏠 Residential Mortgage"], ["btl", "🏘️ Buy-to-Let"], ["investment", "📈 Investment Analysis"]].map(([v, l]) => (
          <button key={v} onClick={() => setMode(v)} style={{ padding: "9px 20px", borderRadius: 10, border: `2px solid ${mode === v ? C.accent : "rgba(255,255,255,0.1)"}`, background: mode === v ? "rgba(249,115,22,0.12)" : "transparent", color: mode === v ? C.accent : C.muted, fontSize: 12, cursor: "pointer", fontFamily: "Georgia,serif", fontWeight: 600 }}>{l}</button>
        ))}
      </div>
      {mode === "mortgage" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <div>
            <div style={{ fontSize: 11, color: C.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 14 }}>Income</div>
            <Inp label="Applicant 1 Gross Annual £" type="number" value={income1} onChange={setIncome1} placeholder="85000" />
            <Inp label="Applicant 2 Gross Annual £ (joint)" type="number" value={income2} onChange={setIncome2} placeholder="0" />
            <Inp label="Other Verified Income £/yr" type="number" value={otherIncome} onChange={setOtherIncome} placeholder="0" />
            <div style={{ fontSize: 11, color: C.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 14, marginTop: 8 }}>Property</div>
            <Inp label="Property Price £" type="number" value={propPrice} onChange={setPropPrice} placeholder="500000" />
            <Inp label="Deposit £" type="number" value={deposit} onChange={setDeposit} placeholder="100000" />
            <Inp label="Mortgage Rate %" type="number" value={mortgageRate} onChange={setMortgageRate} placeholder="4.5" />
            <Inp label="Mortgage Term (years)" type="number" value={mortgageTerm} onChange={setMortgageTerm} placeholder="25" />
            <div style={{ fontSize: 11, color: C.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 14, marginTop: 8 }}>Monthly Commitments</div>
            <Inp label="Existing Mortgage/Rent £/mo" type="number" value={existingMortgage} onChange={setExistingMortgage} placeholder="2500" />
            <Inp label="Car Finance £/mo" type="number" value={carFinance} onChange={setCarFinance} placeholder="0" />
            <Inp label="Credit Cards £/mo" type="number" value={creditCards} onChange={setCreditCards} placeholder="0" />
            <Inp label="Other Loans £/mo" type="number" value={otherLoans} onChange={setOtherLoans} placeholder="0" />
            <Inp label="Childcare £/mo" type="number" value={childcare} onChange={setChildcare} placeholder="0" />
          </div>
          <div>
            <div style={{ fontSize: 11, color: C.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 14 }}>Affordability Assessment</div>
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: "18px 20px", marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                {[["Gross Income", `£${fmt(gross)}`, C.income], ["Net /month", `£${fmt(netMonthly)}`, C.income], ["Loan Required", `£${fmt(loanAmt)}`, C.expense], ["LTV", `${ltv.toFixed(1)}%`, ltv <= 80 ? C.income : ltv <= 90 ? C.saving : C.expense], ["Monthly Payment", `£${fmt(monthlyMortgage)}`, C.expense], ["Stressed Payment", `£${fmt(stressedPmt)}`, C.taken], ["After Mortgage", `£${fmt(disposable)}`, disposable > 500 ? C.income : C.expense], ["Income Multiple", `${multiple.toFixed(2)}×`, multiple <= 4.5 ? C.income : C.expense]].map(([l, v, c]) => (
                  <div key={l} style={{ background: "rgba(255,255,255,0.03)", borderRadius: 8, padding: "10px 12px" }}><div style={{ fontSize: 9, color: C.muted, textTransform: "uppercase", letterSpacing: 1 }}>{l}</div><div style={{ fontSize: 15, fontWeight: 700, color: c, marginTop: 3 }}>{v}</div></div>
                ))}
              </div>
            </div>
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: C.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 10 }}>Lender Stress Tests</div>
              <Score label="Income Multiple ≤ 4.5×" pass={multiple <= 4.5} detail={`${multiple.toFixed(2)}× — lenders accept up to 4.5× (some 5.5×)`} />
              <Score label="LTV ≤ 90%" pass={ltv <= 90} detail={`${ltv.toFixed(1)}% LTV`} />
              <Score label="Debt-to-Income < 43%" pass={dti < 43} detail={`${dti.toFixed(1)}% DTI`} />
              <Score label="Stress Test (rate +3%)" pass={stressedPmt < netMonthly * 0.45} detail={`At ${stressRate}%: £${fmt(stressedPmt)}/mo`} />
            </div>
            <div style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.2)", borderRadius: 12, padding: "14px 16px" }}>
              <div style={{ fontSize: 11, color: C.accent, fontWeight: 700, marginBottom: 10 }}>Maximum Borrowing</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {[["Standard 4.5×", `£${fmt(gross * 4.5)}`], ["Stretch 5.5×", `£${fmt(gross * 5.5)}`], ["With Deposit", `£${fmt(gross * 4.5 + (+deposit || 0))}`], ["Max Property", `£${fmt(gross * 4.5 + (+deposit || 0))}`]].map(([l, v]) => (
                  <div key={l} style={{ background: "rgba(255,255,255,0.04)", borderRadius: 8, padding: "8px 12px" }}><div style={{ fontSize: 10, color: C.muted }}>{l}</div><div style={{ fontSize: 14, fontWeight: 700, color: C.accent }}>{v}</div></div>
                ))}
              </div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 12, lineHeight: 1.6 }}>⚠️ Estimates only. Consult a qualified mortgage broker before applying.</div>
            </div>
          </div>
        </div>
      )}
      {mode === "btl" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <div>
            <Inp label="Purchase Price £" type="number" value={propValue} onChange={setPropValue} placeholder="350000" />
            <Inp label="Expected Monthly Rent £" type="number" value={expectedRent} onChange={setExpectedRent} placeholder="1800" />
            <Inp label="Deposit %" type="number" value={btlDeposit} onChange={setBtlDeposit} placeholder="25" />
            <Inp label="BTL Mortgage Rate %" type="number" value={btlRate} onChange={setBtlRate} placeholder="5.0" />
            <Inp label="Mortgage Term (years)" type="number" value={btlTerm} onChange={setBtlTerm} placeholder="25" />
            <Inp label="Void Period (weeks/yr)" type="number" value={voidPeriod} onChange={setVoidPeriod} placeholder="4" />
            <Inp label="Management Fee %" type="number" value={mgmtFee} onChange={setMgmtFee} placeholder="10" />
            <Inp label="Maintenance % of value/yr" type="number" value={maintenance} onChange={setMaintenance} placeholder="1" />
          </div>
          <div>
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: "18px 20px", marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                {[["BTL Loan", `£${fmt(btlLoan)}`, C.taken], ["Monthly Mortgage", `£${fmt(btlMonthly)}`, C.expense], ["Annual Rent", `£${fmt(annualRent)}`, C.income], ["Annual Profit", `£${fmt(annualProfit)}`, annualProfit > 0 ? C.income : C.expense], ["Monthly Cash Flow", `£${fmt(annualProfit / 12)}`, annualProfit > 0 ? C.income : C.expense], ["ICR Ratio", `${icr.toFixed(2)}×`, icr >= 1.25 ? C.income : C.expense]].map(([l, v, c]) => (
                  <div key={l} style={{ background: "rgba(255,255,255,0.03)", borderRadius: 8, padding: "10px 12px" }}><div style={{ fontSize: 9, color: C.muted, textTransform: "uppercase", letterSpacing: 1 }}>{l}</div><div style={{ fontSize: 15, fontWeight: 700, color: c, marginTop: 3 }}>{v}</div></div>
                ))}
              </div>
            </div>
            <Score label="Min 25% Deposit" pass={+btlDeposit >= 25} detail="Most BTL lenders require 25% minimum" />
            <Score label="ICR ≥ 1.25×" pass={icr >= 1.25} detail={`ICR: ${icr.toFixed(2)}× — lenders need 1.25× minimum`} />
            <Score label="Positive Cash Flow" pass={annualProfit > 0} detail={`£${fmt(Math.abs(annualProfit / 12))}/mo ${annualProfit > 0 ? "profit" : "loss"}`} />
            <Score label="Gross Yield ≥ 5%" pass={grossYield >= 5} detail={`Gross: ${grossYield.toFixed(2)}% · Net: ${netYield.toFixed(2)}%`} />
            <div style={{ background: "rgba(56,189,248,0.06)", border: "1px solid rgba(56,189,248,0.2)", borderRadius: 12, padding: "14px 16px", marginTop: 12 }}>
              <div style={{ fontSize: 11, color: C.saving, fontWeight: 700, marginBottom: 8 }}>Yield Summary</div>
              {[["Gross Yield", `${grossYield.toFixed(2)}%`], ["Net Yield", `${netYield.toFixed(2)}%`], ["Cash on Cash", propValue ? (((annualProfit) / ((+propValue || 1) * (+btlDeposit || 25) / 100)) * 100).toFixed(2) + "%" : "—"]].map(([l, v]) => (
                <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}><span style={{ fontSize: 12, color: C.text }}>{l}</span><span style={{ fontSize: 14, fontWeight: 700, color: C.saving }}>{v}</span></div>
              ))}
              <div style={{ fontSize: 11, color: C.muted, marginTop: 10 }}>⚠️ Excludes stamp duty, legal fees, surveys. Not financial advice.</div>
            </div>
          </div>
        </div>
      )}
      {mode === "investment" && (
        <div style={{ maxWidth: 700 }}>
          <div style={{ background: "rgba(124,58,237,0.06)", border: "1px solid rgba(124,58,237,0.2)", borderRadius: 14, padding: "20px 24px", marginBottom: 20 }}>
            <Inp label="Capital to Invest £" type="number" value={investAmt} onChange={setInvestAmt} placeholder="50000" />
            <Inp label="Your Target Annual Return %" type="number" value={investRate} onChange={setInvestRate} placeholder="7" />
            <Inp label="Time Horizon (years)" type="number" value={investYears} onChange={setInvestYears} placeholder="10" />
          </div>
          {investAmt && (
            <div style={{ display: "grid", gap: 10 }}>
              {[{ name: "Cash / High Interest Savings", rate: 5.0, risk: "Very Low", liquid: "Immediate" }, { name: "S&P 500 Index Fund", rate: 10.5, risk: "Medium", liquid: "Days" }, { name: "UK Property (capital + rental)", rate: 8.0, risk: "Medium-Low", liquid: "Months" }, { name: "Buy-to-Let", rate: +btlRate || 5, risk: "Medium", liquid: "Months" }, { name: "Private Lending / P2P", rate: 10.0, risk: "High", liquid: "Locked" }, { name: `Your Target (${investRate}%)`, rate: +investRate || 7, risk: "—", liquid: "—", highlight: true }].map((inv, i) => {
                const final = (+investAmt) * Math.pow(1 + inv.rate / 100, +investYears || 10);
                const profit = final - (+investAmt);
                return (
                  <div key={i} style={{ background: inv.highlight ? "rgba(249,115,22,0.08)" : C.card, border: `1px solid ${inv.highlight ? "rgba(249,115,22,0.3)" : C.border}`, borderRadius: 12, padding: "14px 18px", display: "grid", gridTemplateColumns: "2fr 80px 100px 100px 100px", alignItems: "center", gap: 12 }}>
                    <div><div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{inv.name}</div><div style={{ fontSize: 10, color: C.muted }}>Risk: {inv.risk} · Liquidity: {inv.liquid}</div></div>
                    <div><div style={{ fontSize: 9, color: C.muted }}>Rate</div><div style={{ fontSize: 14, fontWeight: 700, color: "#a78bfa" }}>{inv.rate}%</div></div>
                    <div><div style={{ fontSize: 9, color: C.muted }}>Final Value</div><div style={{ fontSize: 13, fontWeight: 700, color: C.income }}>£{fmt(final, 0)}</div></div>
                    <div><div style={{ fontSize: 9, color: C.muted }}>Profit</div><div style={{ fontSize: 13, fontWeight: 700, color: C.income }}>£{fmt(profit, 0)}</div></div>
                    <div style={{ height: 5, background: "rgba(255,255,255,0.06)", borderRadius: 3 }}><div style={{ height: "100%", width: `${(inv.rate / 15) * 100}%`, background: inv.highlight ? C.accent : "#a78bfa", borderRadius: 3 }} /></div>
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ fontSize: 11, color: C.muted, marginTop: 16, lineHeight: 1.7 }}>⚠️ Illustrative only. Not financial advice. Consult a qualified IFA before investing.</div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════
// SELINA'S SPENDING
// ══════════════════════════════════════════════════════════
const SELINA_CATS = ["Food & Grocery", "Eat Out", "Kids", "Clothing", "Bills", "Health & Beauty", "Entertainment", "Holiday & Travel", "Household", "Personal", "Other"];
const SELINA_FLAGS = ["Personal", "Family", "Urgent"];
const FLAG_COLORS = { Personal: "#e8b4a0", Family: "#a0c4e8", Urgent: "#e87a7a" };
const CAT_COLORS = { "Food & Grocery": "#e8b4a0", "Eat Out": "#f97316", "Kids": "#a0c4e8", "Clothing": "#e8d4a0", "Bills": "#b4a0e8", "Health & Beauty": "#a0e8c4", "Entertainment": "#e8a0c4", "Holiday & Travel": "#38bdf8", "Household": "#94a3b8", "Personal": "#fb7185", "Other": "#6b7280" };

function SelinaSpending() {
  const [spendings, setSpendings] = useState([]);
  const [desc, setDesc] = useState("");
  const [amt, setAmt] = useState("");
  const [date, setDate] = useState(today());
  const [cat, setCat] = useState("");
  const [flag, setFlag] = useState("");
  const [notes, setNotes] = useState("");
  const [filter, setFilter] = useState("All");
  const add = () => {
    if (!desc || !amt || !cat || !flag) return;
    setSpendings(p => [{ id: uid(), desc, amt: +amt, date, cat, flag, notes }, ...p]);
    setDesc(""); setAmt(""); setNotes(""); setDate(today()); setCat(""); setFlag("");
  };
  const del = id => setSpendings(p => p.filter(s => s.id !== id));
  const filtered = filter === "All" ? spendings : spendings.filter(s => s.flag === filter || s.cat === filter);
  const monthTotal = spendings.filter(s => monthKey(s.date) === monthKey(today())).reduce((sum, s) => sum + s.amt, 0);
  const filteredTotal = filtered.reduce((sum, s) => sum + s.amt, 0);
  const urgentCount = spendings.filter(s => s.flag === "Urgent").length;
  const topCat = Object.entries(spendings.reduce((acc, s) => { acc[s.cat] = (acc[s.cat] || 0) + s.amt; return acc; }, {})).sort((a, b) => b[1] - a[1])[0];
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(160px,1fr))", gap: 12, marginBottom: 24 }}>
        {[{ l: "This Month", v: `£${fmt(monthTotal)}`, c: C.expense, sub: "total spend" }, { l: "Entries", v: spendings.length, c: C.saving, sub: "recorded" }, { l: "Urgent", v: urgentCount, c: "#e87a7a", sub: "flagged" }, { l: "Top Category", v: topCat?.[0] || "—", c: C.accent, sub: topCat ? `£${fmt(topCat[1])}` : "no data" }].map((s, i) => (
          <div key={i} style={{ background: C.card, border: `1px solid ${s.c}33`, borderRadius: 14, padding: "14px 18px" }}>
            <div style={{ fontSize: 10, color: C.muted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 5 }}>{s.l}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: s.c }}>{s.v}</div>
            <div style={{ fontSize: 10, color: C.muted, marginTop: 3 }}>{s.sub}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16 }}>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
          <div style={{ fontSize: 11, color: C.muted, letterSpacing: 2, textTransform: "uppercase", marginBottom: 16 }}>Add Spending</div>
          <Inp label="Description" value={desc} onChange={setDesc} placeholder="e.g. Tesco run" req />
          <Inp label="Amount £" type="number" value={amt} onChange={setAmt} placeholder="0.00" req />
          <Inp label="Date" type="date" value={date} onChange={setDate} />
          <div style={{ marginBottom: 13 }}>
            <div style={{ fontSize: 10, color: C.muted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 8 }}>Category *</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {SELINA_CATS.map(c => (<button key={c} onClick={() => setCat(c)} style={{ padding: "5px 10px", borderRadius: 20, border: `1px solid ${cat === c ? CAT_COLORS[c] : "rgba(255,255,255,0.1)"}`, background: cat === c ? CAT_COLORS[c] + "22" : "transparent", color: cat === c ? CAT_COLORS[c] : C.muted, fontSize: 11, cursor: "pointer", fontFamily: "Georgia,serif" }}>{c}</button>))}
            </div>
          </div>
          <div style={{ marginBottom: 13 }}>
            <div style={{ fontSize: 10, color: C.muted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 8 }}>Flag *</div>
            <div style={{ display: "flex", gap: 8 }}>
              {SELINA_FLAGS.map(f => (<button key={f} onClick={() => setFlag(f)} style={{ flex: 1, padding: "8px 0", borderRadius: 10, border: `2px solid ${flag === f ? FLAG_COLORS[f] : "rgba(255,255,255,0.1)"}`, background: flag === f ? FLAG_COLORS[f] + "22" : "transparent", color: flag === f ? FLAG_COLORS[f] : C.muted, fontSize: 11, cursor: "pointer", fontFamily: "Georgia,serif", fontWeight: 600 }}>{f}</button>))}
            </div>
          </div>
          <Inp label="Notes (optional)" value={notes} onChange={setNotes} placeholder="Any extra detail…" />
          <Btn onClick={add} color={C.expense} full disabled={!desc || !amt || !cat || !flag}>+ Add Spending</Btn>
        </div>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
          <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
            {["All", "Personal", "Family", "Urgent", "Food & Grocery", "Kids", "Clothing", "Bills"].map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{ padding: "5px 12px", borderRadius: 20, border: `1px solid ${filter === f ? C.accent : "rgba(255,255,255,0.1)"}`, background: filter === f ? "rgba(249,115,22,0.15)" : "transparent", color: filter === f ? C.accent : C.muted, fontSize: 11, cursor: "pointer", fontFamily: "Georgia,serif" }}>{f}</button>
            ))}
          </div>
          {filtered.length === 0 && <div style={{ textAlign: "center", padding: "40px 0", color: C.muted }}>No spending recorded yet. Add your first entry!</div>}
          <div style={{ display: "grid", gap: 8, maxHeight: 480, overflowY: "auto" }}>
            {filtered.map(s => (
              <div key={s.id} style={{ display: "grid", gridTemplateColumns: "10px 1fr auto auto auto", alignItems: "center", gap: 12, padding: "12px 14px", background: "rgba(255,255,255,0.03)", borderRadius: 10, border: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: CAT_COLORS[s.cat] || C.muted }} />
                <div><div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{s.desc}</div><div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{fmtShort(s.date)} · {s.cat}{s.notes ? ` · ${s.notes}` : ""}</div></div>
                <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 10px", borderRadius: 20, background: FLAG_COLORS[s.flag] + "22", color: FLAG_COLORS[s.flag] }}>{s.flag}</span>
                <div style={{ fontSize: 14, fontWeight: 700, color: C.expense }}>£{fmt(s.amt)}</div>
                <button onClick={() => del(s.id)} style={{ background: "rgba(239,68,68,0.1)", border: "none", borderRadius: 6, padding: "4px 8px", color: "#ef4444", cursor: "pointer" }}>🗑</button>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16, padding: "12px 16px", background: "rgba(255,255,255,0.03)", borderRadius: 10, border: `1px solid ${C.border}` }}>
            <span style={{ fontSize: 12, color: C.muted }}>Filtered Total</span>
            <span style={{ fontSize: 18, fontWeight: 700, color: C.expense }}>£{fmt(filteredTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════
// MAIN APP
// ══════════════════════════════════════════════════════════
export default function App() {
  const [transactions, setTransactions] = useState([]);
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("dashboard");
  const [modal, setModal] = useState(null);
  const [quickRepay, setQuickRepayState] = useState(null);
  const [toast, setToast] = useState("");
  const [syncStatus, setSyncStatus] = useState("synced");
  const showToast = msg => { setToast(msg); setTimeout(() => setToast(""), 2800); };
  useEffect(() => { loadAll(); }, []);
  const loadAll = async () => {
    setLoading(true);
    try {
      const { data: txData, error: txErr } = await supabase.from("transactions").select("*").eq("user_id", USER_ID).order("date", { ascending: false });
      if (txErr) throw txErr;
      const { data: loanData, error: loanErr } = await supabase.from("personal_loans").select("*").eq("user_id", USER_ID).order("date", { ascending: false });
      if (loanErr) throw loanErr;
      const { data: repData, error: repErr } = await supabase.from("loan_repayments").select("*").eq("user_id", USER_ID).order("date", { ascending: true });
      if (repErr) throw repErr;
      setTransactions(txData || []);
      setLoans((loanData || []).map(loan => ({ ...loan, repayments: (repData || []).filter(r => r.loan_id === loan.id) })));
      setSyncStatus("synced");
    } catch (err) { console.error("Load error:", err); setSyncStatus("error"); showToast("⚠️ Could not connect to database."); }
    setLoading(false);
  };
  const saveTx = async tx => {
    setSyncStatus("saving");
    try {
      const { error } = await supabase.from("transactions").upsert({ id: tx.id, user_id: USER_ID, type: tx.type, date: tx.date, description: tx.description, cat: tx.cat, amt: tx.amt, notes: tx.notes || "" });
      if (error) throw error;
      setTransactions(prev => { const exists = prev.find(t => t.id === tx.id); return exists ? prev.map(t => t.id === tx.id ? tx : t) : [tx, ...prev]; });
      setSyncStatus("synced");
      showToast(tx.type === "expense" ? "💸 Expense saved" : tx.type === "income" ? "💰 Income recorded" : "🏦 Saving logged");
    } catch (err) { setSyncStatus("error"); showToast("❌ Failed to save."); }
  };
  const deleteTx = async id => {
    if (!confirm("Delete this record?")) return;
    setSyncStatus("saving");
    try {
      const { error } = await supabase.from("transactions").delete().eq("id", id).eq("user_id", USER_ID);
      if (error) throw error;
      setTransactions(prev => prev.filter(t => t.id !== id));
      setSyncStatus("synced"); showToast("🗑 Record deleted");
    } catch (err) { setSyncStatus("error"); showToast("❌ Failed to delete."); }
  };
  const savePersonalLoan = async loan => {
    setSyncStatus("saving");
    try {
      const { error: loanErr } = await supabase.from("personal_loans").upsert({ id: loan.id, user_id: USER_ID, direction: loan.direction, borrower: loan.borrower, relationship: loan.relationship || "", purpose: loan.purpose || "", principal: loan.principal, date: loan.date, agreed_rate: loan.agreed_rate || 0, agreed_term_months: loan.agreed_term_months || 12, due_date: loan.due_date || "", notes: loan.notes || "", status: loan.status || "active" });
      if (loanErr) throw loanErr;
      if (loan.repayments && loan.repayments.length > 0) { const { error: repErr } = await supabase.from("loan_repayments").upsert(loan.repayments.map(r => ({ id: r.id, loan_id: loan.id, user_id: USER_ID, date: r.date, amt: r.amt, note: r.note || "" }))); if (repErr) throw repErr; }
      setLoans(prev => { const exists = prev.find(l => l.id === loan.id); return exists ? prev.map(l => l.id === loan.id ? loan : l) : [loan, ...prev]; });
      setSyncStatus("synced"); showToast(loan.direction === "given" ? "💸 Loan given recorded" : "💰 Loan taken recorded");
    } catch (err) { setSyncStatus("error"); showToast("❌ Failed to save loan."); }
  };
  const deletePersonalLoan = async id => {
    if (!confirm("Delete this loan and all its repayments?")) return;
    setSyncStatus("saving");
    try {
      await supabase.from("loan_repayments").delete().eq("loan_id", id);
      const { error } = await supabase.from("personal_loans").delete().eq("id", id).eq("user_id", USER_ID);
      if (error) throw error;
      setLoans(prev => prev.filter(l => l.id !== id));
      setSyncStatus("synced"); showToast("🗑 Loan deleted");
    } catch (err) { setSyncStatus("error"); showToast("❌ Failed to delete loan."); }
  };
  const recordQuickRepay = async (updatedLoan, newRepayment) => {
    setSyncStatus("saving");
    try {
      const { error: repErr } = await supabase.from("loan_repayments").insert({ id: newRepayment.id, loan_id: updatedLoan.id, user_id: USER_ID, date: newRepayment.date, amt: newRepayment.amt, note: newRepayment.note || "" });
      if (repErr) throw repErr;
      const { error: loanErr } = await supabase.from("personal_loans").update({ status: updatedLoan.status }).eq("id", updatedLoan.id);
      if (loanErr) throw loanErr;
      setLoans(prev => prev.map(l => l.id === updatedLoan.id ? updatedLoan : l));
      setSyncStatus("synced"); showToast("✅ Payment recorded successfully");
    } catch (err) { setSyncStatus("error"); showToast("❌ Failed to record payment."); }
    setQuickRepayState(null);
  };
  const TABS = [
    { id: "dashboard", l: "📊 Dashboard" },
    { id: "expenses", l: "💸 Expenses" },
    { id: "income", l: "💰 Income" },
    { id: "savings", l: "🏦 Savings" },
    { id: "personalLoans", l: "🤝 Loans (People)" },
    { id: "affordability", l: "🏠 Affordability" },
    { id: "selina", l: "👜 Selina's Spending" },
  ];
  const addBtnMap = { expenses: ["+ Add Expense", "tx", C.expense], income: ["+ Add Income", "tx", C.income], savings: ["+ Add Saving", "tx", C.saving], personalLoans: ["+ Add Loan", "personalLoan", C.given], dashboard: ["+ Transaction", "tx", C.accent] };
  const addBtn = addBtnMap[tab];
  const syncColor = syncStatus === "synced" ? C.income : syncStatus === "saving" ? C.saving : "#ef4444";
  const syncLabel = syncStatus === "synced" ? "☁️ Synced" : syncStatus === "saving" ? "⏳ Saving…" : "⚠️ Error";
  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "Georgia,serif", fontSize: 14 }}>
      <div style={{ background: "linear-gradient(160deg,#08081a 0%,#12083a 55%,#08180a 100%)", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
        <div style={{ padding: "20px 32px 0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ fontSize: 9, letterSpacing: 5, color: "#7c3aed", textTransform: "uppercase", marginBottom: 4 }}>Personal Finance Manager</div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 400, letterSpacing: -0.5 }}>My <span style={{ color: C.accent, fontStyle: "italic" }}>Finance</span> Hub</h1>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div style={{ fontSize: 11, color: syncColor, background: syncColor + "18", border: `1px solid ${syncColor}44`, borderRadius: 20, padding: "4px 12px" }}>{syncLabel}</div>
            <button onClick={loadAll} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "6px 12px", color: C.muted, cursor: "pointer", fontSize: 11, fontFamily: "Georgia,serif" }}>🔄 Refresh</button>
            {addBtn && <button onClick={() => setModal({ type: addBtn[1], editing: null })} style={{ background: addBtn[2], border: "none", borderRadius: 10, padding: "10px 22px", color: "#fff", fontSize: 13, cursor: "pointer", fontFamily: "Georgia,serif", fontWeight: 700, boxShadow: `0 0 24px ${addBtn[2]}44` }}>{addBtn[0]}</button>}
          </div>
        </div>
        <div style={{ display: "flex", gap: 0, overflowX: "auto", padding: "14px 32px 0" }}>
          {TABS.map(t => (<button key={t.id} onClick={() => setTab(t.id)} style={{ padding: "10px 18px", border: "none", borderBottom: `3px solid ${tab === t.id ? C.accent : "transparent"}`, background: "transparent", color: tab === t.id ? C.accent : C.muted, fontSize: 12, cursor: "pointer", fontFamily: "Georgia,serif", whiteSpace: "nowrap", fontWeight: tab === t.id ? 700 : 400, transition: "all .2s" }}>{t.l}</button>))}
        </div>
      </div>
      <div style={{ padding: "28px 32px", maxWidth: 1280, margin: "0 auto" }}>
        {loading ? <Spinner /> : (
          <>
            {tab === "dashboard" && <Dashboard transactions={transactions} loans={loans} setQuickRepay={setQuickRepayState} setTab={setTab} />}
            {tab === "expenses" && <TxList transactions={transactions} onEdit={t => setModal({ type: "tx", editing: t })} onDelete={deleteTx} filterType="expense" />}
            {tab === "income" && <TxList transactions={transactions} onEdit={t => setModal({ type: "tx", editing: t })} onDelete={deleteTx} filterType="income" />}
            {tab === "savings" && <TxList transactions={transactions} onEdit={t => setModal({ type: "tx", editing: t })} onDelete={deleteTx} filterType="saving" />}
            {tab === "personalLoans" && <PersonalLoansView loans={loans} onUpdate={l => setModal({ type: "personalLoan", editing: l })} onAdd={() => setModal({ type: "personalLoan", editing: null })} onDelete={deletePersonalLoan} setQuickRepay={setQuickRepayState} />}
            {tab === "affordability" && <AffordabilityCalc />}
            {tab === "selina" && <SelinaSpending />}
          </>
        )}
      </div>
      {modal?.type === "tx" && (<Modal title={modal.editing ? "Edit Transaction" : "New Transaction"} onClose={() => setModal(null)}><TxForm onSave={saveTx} onClose={() => setModal(null)} initial={modal.editing} /></Modal>)}
      {modal?.type === "personalLoan" && (<Modal title={modal.editing ? "Edit Loan Record" : "Add New Loan"} onClose={() => setModal(null)} wide><PersonalLoanForm onSave={savePersonalLoan} onClose={() => setModal(null)} initial={modal.editing} /></Modal>)}
      {quickRepay && (<Modal title="Record Repayment" onClose={() => setQuickRepayState(null)}><QuickRepayModal loan={quickRepay} onSave={recordQuickRepay} onClose={() => setQuickRepayState(null)} /></Modal>)}
      {toast && <div style={{ position: "fixed", bottom: 24, right: 24, background: "#12122a", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 12, padding: "13px 22px", fontSize: 13, color: C.text, boxShadow: "0 12px 40px rgba(0,0,0,0.6)", zIndex: 9999 }}>{toast}</div>}
      <style>{`*{box-sizing:border-box;}::-webkit-scrollbar{width:5px;height:5px;}::-webkit-scrollbar-track{background:#0a0a18;}::-webkit-scrollbar-thumb{background:#2a2a40;border-radius:3px;}input::-webkit-outer-spin-button,input::-webkit-inner-spin-button{opacity:.3;}details summary{list-style:none;}details summary::-webkit-details-marker{display:none;}`}</style>
    </div>
  );
}
