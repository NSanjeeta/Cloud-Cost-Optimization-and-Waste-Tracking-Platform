import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

const emptyResource = {
  name: "",
  provider: "AWS",
  type: "",
  owner: "",
  team: "",
  monthlyCost: "",
  usagePercent: "",
  lastUsedDate: new Date().toISOString().slice(0, 10)
};

const emptyRule = {
  name: "",
  condition: "usageBelow",
  threshold: 10,
  recommendation: "downsize",
  estimatedSavingsPercent: 50
};

export default function App() {
  const [session, setSession] = useState(() => {
    const token = localStorage.getItem("cloudsaver-token");
    const user = localStorage.getItem("cloudsaver-user");
    return token && user ? { token, user: JSON.parse(user) } : null;
  });
  const [page, setPage] = useState("dashboard");
  const [notice, setNotice] = useState("");

  const logout = () => {
    localStorage.removeItem("cloudsaver-token");
    localStorage.removeItem("cloudsaver-user");
    setSession(null);
  };

  if (!session) {
    return (
      <AuthPage
        onLogin={(result) => {
          localStorage.setItem("cloudsaver-token", result.token);
          localStorage.setItem("cloudsaver-user", JSON.stringify(result.user));
          setSession({ token: result.token, user: result.user });
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={() => setPage("dashboard")}>
          <span className="brand-mark">C</span>
          <span>CloudSaver<small>RESOURCE INTELLIGENCE</small></span>
        </a>
        <nav className="navigation">
          {["dashboard", "resources", "upload", "rules", "approvals"].map((item) => (
            <button
              key={item}
              className={page === item ? "nav-link active" : "nav-link"}
              onClick={() => setPage(item)}
            >
              {item}
            </button>
          ))}
        </nav>
        <div className="user-menu">
          <span className="role-pill">{session.user.role}</span>
          <span>{session.user.name}</span>
          <button className="quiet-button" onClick={logout}>Sign out</button>
        </div>
      </header>
      <main className="main-content">
        {notice && (
          <div className="notice" role="status">
            {notice}
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}
        {page === "dashboard" && <DashboardPage token={session.token} />}
        {page === "resources" && (
          <ResourcesPage
            token={session.token}
            setNotice={setNotice}
          />
        )}
        {page === "upload" && (
          <UploadPage token={session.token} setNotice={setNotice} />
        )}
        {page === "rules" && (
          <RulesPage
            token={session.token}
            role={session.user.role}
            setNotice={setNotice}
          />
        )}
        {page === "approvals" && (
          <ApprovalsPage
            token={session.token}
            role={session.user.role}
            setNotice={setNotice}
          />
        )}
      </main>
    </div>
  );
}

function DashboardPage({ token }) {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setDashboard((await api("/dashboard", { token })).dashboard);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  if (error) return <><PageHeading eyebrow="OVERVIEW" title="Spend & savings" subtitle="A snapshot of your tracked cloud footprint." /><div className="error-box">{error}</div></>;
  if (!dashboard) return <p className="muted">Loading dashboard…</p>;

  const providerMax = Math.max(...dashboard.spendByProvider.map((item) => item.monthlySpend), 1);
  const teamMax = Math.max(...dashboard.spendByTeam.map((item) => item.monthlySpend), 1);
  const money = (value) => `$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <>
      <PageHeading eyebrow="OVERVIEW" title="Spend & savings" subtitle="A clear snapshot of your tracked cloud footprint." action={<button className="secondary-button" onClick={load}>Refresh</button>} />
      <section className="metric-grid">
        <MetricCard label="Tracked resources" value={dashboard.resourceCount} icon="▦" detail="Across all teams" />
        <MetricCard label="Monthly cloud spend" value={money(dashboard.totalMonthlySpend)} icon="$" detail="Current tracked costs" />
        <MetricCard label="Potential savings" value={money(dashboard.potentialMonthlySavings)} icon="↘" detail="Flagged or requested" positive />
        <MetricCard label="Achieved savings" value={money(dashboard.achievedMonthlySavings)} icon="✓" detail="Resolved recommendations" positive />
      </section>
      <section className="dashboard-columns">
        <div className="panel chart-panel">
          <div className="panel-heading"><div><p className="eyebrow">COST DISTRIBUTION</p><h2>Spend by provider</h2></div></div>
          {dashboard.spendByProvider.length === 0 ? <EmptyState title="No spend to show" text="Add resources to see provider totals." /> : dashboard.spendByProvider.map((item) => (
            <div className="bar-row" key={item.provider}>
              <div className="bar-label"><span>{item.provider}</span><strong>{money(item.monthlySpend)}</strong></div>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${(item.monthlySpend / providerMax) * 100}%` }} /></div>
            </div>
          ))}
        </div>
        <div className="panel chart-panel">
          <div className="panel-heading"><div><p className="eyebrow">TEAM BREAKDOWN</p><h2>Spend by team</h2></div></div>
          {dashboard.spendByTeam.length === 0 ? <EmptyState title="No teams to show" text="Assign resources to teams to see totals." /> : dashboard.spendByTeam.map((item) => (
            <div className="bar-row" key={item.team}>
              <div className="bar-label"><span>{item.team}</span><strong>{money(item.monthlySpend)}</strong></div>
              <div className="bar-track"><div className="bar-fill bar-fill-blue" style={{ width: `${(item.monthlySpend / teamMax) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      </section>
      <p className="dashboard-footnote">Savings are estimates from configured rules. No live cloud provider data is connected.</p>
    </>
  );
}

function MetricCard({ label, value, icon, detail, positive }) {
  return (
    <article className="metric-card">
      <div className={positive ? "metric-icon positive" : "metric-icon"}>{icon}</div>
      <p>{label}</p>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function AuthPage({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const path = mode === "login" ? "/auth/login" : "/auth/register";
      const result = await api(path, { method: "POST", body: form });
      onLogin(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-aside">
        <div className="auth-emblem">C</div>
        <p className="eyebrow">CLOUD COST OPTIMIZATION</p>
        <h1>Find the waste.<br /><span>Fund what matters.</span></h1>
        <p className="auth-copy">
          Bring cloud resources into focus, surface savings opportunities, and
          track every decision through to resolution.
        </p>
        <div className="auth-stat"><strong>01</strong><span>One clear view of your cloud spend</span></div>
        <div className="auth-stat"><strong>02</strong><span>Actionable signals, not more noise</span></div>
        <div className="auth-stat"><strong>03</strong><span>Every recommendation accounted for</span></div>
      </div>
      <div className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow">WELCOME TO CLOUDSAVER</p>
          <h2>{mode === "login" ? "Sign in to your workspace" : "Create your account"}</h2>
          <p className="muted">{mode === "login" ? "Pick up where your team left off." : "New accounts are created with the Engineer role."}</p>
          {error && <div className="error-box">{error}</div>}
          <form onSubmit={submit} className="form-stack">
            {mode === "register" && (
              <label>Full name<input required minLength="2" maxLength="80" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            )}
            <label>Email address<input required type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label>Password<input required type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 10 : undefined} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
            <button className="primary-button full-width" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"} <span>→</span></button>
          </form>
          <p className="switch-auth">
            {mode === "login" ? "New to CloudSaver?" : "Already have an account?"}
            <button onClick={() => { setError(""); setMode(mode === "login" ? "register" : "login"); }}>
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
          <p className="auth-footnote">Access is secured with role-based permissions.</p>
        </div>
      </div>
    </div>
  );
}

function ResourcesPage({ token, setNotice }) {
  const [resources, setResources] = useState([]);
  const [form, setForm] = useState(emptyResource);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await api("/resources", { token });
      setResources(result.resources);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  async function save(event) {
    event.preventDefault();
    setError("");
    try {
      await api(editing ? `/resources/${editing}` : "/resources", {
        token,
        method: editing ? "PUT" : "POST",
        body: { ...form, monthlyCost: Number(form.monthlyCost), usagePercent: Number(form.usagePercent) }
      });
      setForm(emptyResource);
      setEditing(null);
      setNotice(editing ? "Resource updated." : "Resource added.");
      await load();
    } catch (requestError) {
      setError(requestError.details?.map((item) => item.message).join(", ") || requestError.message);
    }
  }

  function edit(resource) {
    setEditing(resource._id);
    setForm({
      name: resource.name,
      provider: resource.provider,
      type: resource.type,
      owner: resource.owner,
      team: resource.team,
      monthlyCost: resource.monthlyCost,
      usagePercent: resource.usagePercent,
      lastUsedDate: resource.lastUsedDate.slice(0, 10)
    });
  }

  async function remove(resourceId) {
    if (!window.confirm("Delete this resource?")) return;
    try {
      await api(`/resources/${resourceId}`, { token, method: "DELETE" });
      setNotice("Resource deleted.");
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <>
      <PageHeading eyebrow="INVENTORY" title="Cloud resources" subtitle="Keep your cloud footprint visible and actionable." />
      {error && <div className="error-box">{error}</div>}
      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">RESOURCE DETAILS</p><h2>{editing ? "Update resource" : "Add a resource"}</h2></div></div>
        <form className="resource-form" onSubmit={save}>
          <label>Resource name<input required minLength="2" maxLength="120" value={form.name} onChange={(e) => update("name", e.target.value)} /></label>
          <label>Provider<select value={form.provider} onChange={(e) => update("provider", e.target.value)}><option>AWS</option><option>Azure</option><option>GCP</option><option>Other</option></select></label>
          <label>Resource type<input required value={form.type} onChange={(e) => update("type", e.target.value)} placeholder="EC2, SQL, Storage…" /></label>
          <label>Owner<input required value={form.owner} onChange={(e) => update("owner", e.target.value)} /></label>
          <label>Team<input required value={form.team} onChange={(e) => update("team", e.target.value)} /></label>
          <label>Monthly cost ($)<input required type="number" min="0" step="0.01" value={form.monthlyCost} onChange={(e) => update("monthlyCost", e.target.value)} /></label>
          <label>Usage (%)<input required type="number" min="0" max="100" step="0.1" value={form.usagePercent} onChange={(e) => update("usagePercent", e.target.value)} /></label>
          <label>Last used<input required type="date" value={form.lastUsedDate} onChange={(e) => update("lastUsedDate", e.target.value)} /></label>
          <div className="form-actions"><button className="primary-button">{editing ? "Save changes" : "Add resource"} <span>→</span></button>{editing && <button className="quiet-button" type="button" onClick={() => { setEditing(null); setForm(emptyResource); }}>Cancel</button>}</div>
        </form>
      </section>
      <section className="panel table-panel">
        <div className="panel-heading"><div><p className="eyebrow">TRACKED ASSETS</p><h2>Resources <span className="count-badge">{resources.length}</span></h2></div></div>
        {resources.length === 0 ? <EmptyState title="No resources yet" text="Add a resource above or import a CSV to get started." /> : (
          <div className="table-scroll"><table><thead><tr><th>Name</th><th>Provider / type</th><th>Owner / team</th><th>Monthly cost</th><th>Usage</th><th>Last used</th><th></th></tr></thead>
            <tbody>{resources.map((resource) => <tr key={resource._id}><td><strong>{resource.name}</strong></td><td><span className="provider-tag">{resource.provider}</span><small>{resource.type}</small></td><td>{resource.owner}<small>{resource.team}</small></td><td>${Number(resource.monthlyCost).toFixed(2)}</td><td><span className={resource.usagePercent < 10 ? "usage-low" : ""}>{resource.usagePercent}%</span></td><td>{new Date(resource.lastUsedDate).toLocaleDateString()}</td><td className="row-actions"><button onClick={() => edit(resource)}>Edit</button><button className="danger-link" onClick={() => remove(resource._id)}>Delete</button></td></tr>)}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}

function UploadPage({ token, setNotice }) {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [rowErrors, setRowErrors] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(event) {
    event.preventDefault();
    if (!file) return setError("Choose a CSV file first.");
    setError("");
    setRowErrors([]);
    setResult(null);
    setBusy(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const response = await api("/resources/upload/csv", { token, method: "POST", body: formData });
      setResult(response);
      setNotice(`${response.imported} resources imported.`);
    } catch (requestError) {
      setRowErrors(requestError.invalidRows || []);
      setError(requestError.details?.map((item) => item.message).join(", ") || requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading eyebrow="BULK IMPORT" title="Import resources" subtitle="Upload a CSV and get row-by-row validation feedback." />
      <section className="panel import-panel">
        <div className="upload-icon">↑</div>
        <h2>Bring your inventory in</h2>
        <p className="muted">CSV only · up to 256 KB · valid rows are imported while invalid rows are reported.</p>
        <p className="csv-schema"><code>name, provider, type, owner, team, monthlyCost, usagePercent, lastUsedDate</code></p>
        <form onSubmit={upload}>
          <label className="file-picker">Choose CSV file<input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] || null)} />{file && <span>{file.name}</span>}</label>
          <button className="primary-button" disabled={busy || !file}>{busy ? "Uploading…" : "Upload CSV"} <span>→</span></button>
        </form>
        {error && <div className="error-box">{error}</div>}
        {rowErrors.length > 0 && <div className="import-result">{rowErrors.map((row) => <div className="row-error" key={row.rowNumber}><span>Row {row.rowNumber}</span>{row.errors.join("; ")}</div>)}</div>}
        {result && <div className="import-result"><strong>{result.message}</strong>{result.invalidRows.map((row) => <div className="row-error" key={row.rowNumber}><span>Row {row.rowNumber}</span>{row.errors.join("; ")}</div>)}</div>}
      </section>
    </>
  );
}

function RulesPage({ token, role, setNotice }) {
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState(emptyRule);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const load = useCallback(async () => {
    try { setRules((await api("/rules", { token })).rules); }
    catch (requestError) { setError(requestError.message); }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  async function save(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/rules", { token, method: "POST", body: { ...form, threshold: Number(form.threshold), estimatedSavingsPercent: Number(form.estimatedSavingsPercent) } });
      setForm(emptyRule);
      setNotice("Waste rule added.");
      await load();
    } catch (requestError) {
      setError(requestError.details?.map((item) => item.message).join(", ") || requestError.message);
    }
  }

  async function evaluate() {
    try {
      const response = await api("/rules/evaluate", { token, method: "POST" });
      setResult(response);
      setNotice(`Evaluation complete: ${response.evaluated} recommendation(s) flagged or refreshed.`);
    } catch (requestError) { setError(requestError.message); }
  }

  async function remove(id) {
    try {
      await api(`/rules/${id}`, { token, method: "DELETE" });
      await load();
      setNotice("Rule removed.");
    } catch (requestError) { setError(requestError.message); }
  }

  return (
    <>
      <PageHeading eyebrow="WASTE DETECTION" title="Optimization rules" subtitle="Turn simple utilization signals into estimated savings." action={role === "Admin" && <button className="primary-button" onClick={evaluate}>Run evaluation <span>→</span></button>} />
      {error && <div className="error-box">{error}</div>}
      {role === "Admin" && <section className="panel"><div className="panel-heading"><div><p className="eyebrow">RULE CONFIGURATION</p><h2>Create a rule</h2></div></div>
        <form className="resource-form" onSubmit={save}>
          <label>Rule name<input required minLength="2" maxLength="100" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Condition<select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}><option value="usageBelow">Usage below (%)</option><option value="unusedForDays">Unused for (days)</option></select></label>
          <label>Threshold<input required type="number" min="0" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} /></label>
          <label>Recommendation<select value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })}><option value="stop">Stop</option><option value="downsize">Downsize</option><option value="delete">Delete</option></select></label>
          <label>Estimated savings (%)<input required type="number" min="0" max="100" value={form.estimatedSavingsPercent} onChange={(e) => setForm({ ...form, estimatedSavingsPercent: e.target.value })} /></label>
          <div className="form-actions"><button className="primary-button">Add rule <span>→</span></button></div>
        </form>
      </section>}
      <section className="panel"><div className="panel-heading"><div><p className="eyebrow">ACTIVE SIGNALS</p><h2>Rules <span className="count-badge">{rules.length}</span></h2></div></div>
        {rules.length === 0 ? <EmptyState title="No rules configured" text={role === "Admin" ? "Create your first waste detection rule." : "An Admin can configure detection rules."} /> : <div className="rule-list">{rules.map((rule) => <div className="rule-card" key={rule._id}><div className="rule-icon">◎</div><div className="rule-info"><strong>{rule.name}</strong><span>{rule.condition === "usageBelow" ? `Usage under ${rule.threshold}%` : `Unused for ${rule.threshold} days`}</span></div><span className="action-pill">{rule.recommendation}</span><span className="saving-hint">~{rule.estimatedSavingsPercent}% savings</span>{role === "Admin" && <button className="danger-link" onClick={() => remove(rule._id)}>Remove</button>}</div>)}</div>}
      </section>
      {result && <section className="panel"><div className="panel-heading"><div><p className="eyebrow">LATEST RUN</p><h2>Recommendations created or refreshed</h2></div></div><p>{result.evaluated} matches</p></section>}
    </>
  );
}

function ApprovalsPage({ token, role, setNotice }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try { setItems((await api("/rules/recommendations", { token })).recommendations); }
    catch (requestError) { setError(requestError.message); }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  async function transition(id, action) {
    try {
      await api(`/recommendations/${id}/${action}`, {
        token,
        method: "POST",
        body: action === "approve" || action === "dismiss" ? { note: "" } : undefined
      });
      setNotice(`Recommendation ${action === "request" ? "requested" : action === "approve" ? "approved" : "dismissed"}.`);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <>
      <PageHeading eyebrow="DECISIONS" title="Recommendations" subtitle="Follow each flagged opportunity through its approval and resolution." />
      {error && <div className="error-box">{error}</div>}
      {items.length === 0 ? <section className="panel"><EmptyState title="Nothing to review" text="Recommendations will appear here after rules are evaluated." /></section> : <div className="recommendation-list">{items.map((item) => <article className="recommendation-card" key={item._id}><div className="recommendation-top"><span className={`status-pill status-${item.status.toLowerCase()}`}>{item.status}</span><span className="action-pill">{item.action}</span></div><h2>{item.resource?.name || "Resource"}</h2><p className="muted">{item.resource?.provider} · {item.resource?.type} · {item.rule?.name}</p><div className="saving-value">${Number(item.estimatedMonthlySaving).toFixed(2)}<small> estimated monthly saving</small></div><div className="history-list">{item.history.map((entry, index) => <span key={`${entry.status}-${index}`}><i />{entry.status}<small>{new Date(entry.changedAt).toLocaleString()}</small></span>)}</div><div className="recommendation-actions">{item.status === "Flagged" && role === "Engineer" && <button className="primary-button" onClick={() => transition(item._id, "request")}>Request action <span>→</span></button>}{item.status === "Requested" && role === "Admin" && <><button className="primary-button" onClick={() => transition(item._id, "approve")}>Approve & resolve <span>✓</span></button><button className="secondary-button" onClick={() => transition(item._id, "dismiss")}>Dismiss</button></>}</div></article>)}</div>}
    </>
  );
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="muted">{subtitle}</p></div>{action}</div>;
}

function EmptyState({ title, text }) {
  return <div className="empty-state"><div>◌</div><h3>{title}</h3><p>{text}</p></div>;
}
