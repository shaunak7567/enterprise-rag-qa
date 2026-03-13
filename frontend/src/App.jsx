import { useState, useRef, useEffect, useCallback } from "react";

// ── Config ──────────────────────────────────────────────────────────────────
const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

// ── Styles injected globally ────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Mono:ital,wght@0,400;0,500;1,400&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;1,9..40,300&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg:        #09090f;
    --surface:   #111118;
    --surface2:  #16161f;
    --border:    #1e1e2e;
    --accent:    #6366f1;
    --accent2:   #818cf8;
    --accent3:   #c7d2fe;
    --green:     #34d399;
    --amber:     #fbbf24;
    --red:       #f87171;
    --text:      #e2e8f0;
    --muted:     #64748b;
    --mono:      'DM Mono', monospace;
    --sans:      'DM Sans', sans-serif;
    --display:   'Syne', sans-serif;
  }

  html, body, #root { height: 100%; }

  body {
    background: var(--bg);
    color: var(--text);
    font-family: var(--sans);
    font-size: 14px;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
    overflow: hidden;
  }

  /* Scrollbar */
  ::-webkit-scrollbar { width: 4px; height: 4px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }

  /* Grid noise overlay */
  body::before {
    content: '';
    position: fixed; inset: 0;
    background-image:
      linear-gradient(var(--border) 1px, transparent 1px),
      linear-gradient(90deg, var(--border) 1px, transparent 1px);
    background-size: 40px 40px;
    opacity: 0.18;
    pointer-events: none;
    z-index: 0;
  }

  /* Glows */
  body::after {
    content: '';
    position: fixed;
    top: -20%; left: -10%;
    width: 60vw; height: 60vw;
    background: radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%);
    pointer-events: none; z-index: 0;
  }

  .app-shell {
    position: relative; z-index: 1;
    height: 100vh;
    display: grid;
    grid-template-columns: 260px 1fr;
    grid-template-rows: 52px 1fr;
  }

  /* ── Topbar ── */
  .topbar {
    grid-column: 1 / -1;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 20px;
    border-bottom: 1px solid var(--border);
    background: rgba(9,9,15,0.9);
    backdrop-filter: blur(12px);
  }
  .topbar-brand {
    display: flex; align-items: center; gap: 10px;
  }
  .topbar-logo {
    width: 28px; height: 28px;
    background: linear-gradient(135deg, var(--accent), #a855f7);
    border-radius: 7px;
    display: flex; align-items: center; justify-content: center;
    font-size: 14px;
  }
  .topbar-title {
    font-family: var(--display);
    font-weight: 700; font-size: 15px;
    letter-spacing: -0.3px;
    background: linear-gradient(90deg, var(--text), var(--accent2));
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .topbar-right { display: flex; align-items: center; gap: 8px; }
  .status-pill {
    display: flex; align-items: center; gap: 5px;
    padding: 3px 10px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface);
    font-family: var(--mono); font-size: 11px; color: var(--muted);
  }
  .status-dot {
    width: 6px; height: 6px; border-radius: 50%;
    background: var(--green);
    box-shadow: 0 0 6px var(--green);
    animation: pulse-dot 2s ease-in-out infinite;
  }
  @keyframes pulse-dot { 0%,100%{opacity:1} 50%{opacity:0.4} }

  /* ── Sidebar ── */
  .sidebar {
    border-right: 1px solid var(--border);
    background: var(--surface);
    overflow-y: auto;
    padding: 16px 12px;
    display: flex; flex-direction: column; gap: 20px;
  }
  .sidebar-section-title {
    font-family: var(--mono); font-size: 10px;
    text-transform: uppercase; letter-spacing: 1.5px;
    color: var(--muted);
    padding: 0 6px; margin-bottom: 6px;
  }
  .ingest-zone {
    border: 1.5px dashed var(--border);
    border-radius: 10px;
    padding: 20px 14px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    background: var(--surface2);
  }
  .ingest-zone:hover, .ingest-zone.drag-over {
    border-color: var(--accent);
    background: rgba(99,102,241,0.06);
  }
  .ingest-icon { font-size: 24px; margin-bottom: 8px; }
  .ingest-label { font-size: 12px; color: var(--muted); line-height: 1.5; }
  .ingest-label strong { color: var(--text); display: block; margin-bottom: 2px; }
  .url-row { display: flex; gap: 6px; }
  .url-input {
    flex: 1;
    background: var(--surface2); border: 1px solid var(--border);
    border-radius: 7px; padding: 7px 10px;
    color: var(--text); font-family: var(--mono); font-size: 11px;
    outline: none; transition: border 0.2s;
  }
  .url-input:focus { border-color: var(--accent); }
  .url-input::placeholder { color: var(--muted); }

  .btn {
    padding: 7px 14px; border-radius: 7px; border: none;
    font-family: var(--sans); font-size: 12px; font-weight: 500;
    cursor: pointer; transition: all 0.15s;
    display: flex; align-items: center; gap: 5px;
  }
  .btn-primary {
    background: var(--accent); color: #fff;
  }
  .btn-primary:hover { background: #4f46e5; }
  .btn-ghost {
    background: var(--surface2); color: var(--muted);
    border: 1px solid var(--border);
  }
  .btn-ghost:hover { color: var(--text); border-color: var(--muted); }
  .btn:disabled { opacity: 0.4; cursor: not-allowed; }

  /* Ingested docs list */
  .doc-list { display: flex; flex-direction: column; gap: 4px; }
  .doc-item {
    display: flex; align-items: center; gap: 8px;
    padding: 7px 10px;
    background: var(--surface2); border-radius: 7px;
    border: 1px solid var(--border);
    font-size: 11px;
  }
  .doc-icon { font-size: 14px; flex-shrink: 0; }
  .doc-name { color: var(--text); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .doc-meta { color: var(--muted); font-family: var(--mono); font-size: 10px; flex-shrink: 0; }

  /* Stats row in sidebar */
  .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .stat-box {
    background: var(--surface2); border: 1px solid var(--border);
    border-radius: 8px; padding: 10px;
    text-align: center;
  }
  .stat-val {
    font-family: var(--display); font-weight: 700; font-size: 20px;
    color: var(--accent2);
  }
  .stat-lbl { font-size: 10px; color: var(--muted); margin-top: 2px; }

  /* ── Main / Chat ── */
  .main {
    display: flex; flex-direction: column;
    overflow: hidden;
  }
  .chat-area {
    flex: 1; overflow-y: auto;
    padding: 24px 32px;
    display: flex; flex-direction: column; gap: 20px;
  }

  /* Empty state */
  .empty-state {
    margin: auto;
    text-align: center;
    max-width: 480px;
  }
  .empty-graphic {
    width: 72px; height: 72px;
    margin: 0 auto 20px;
    background: linear-gradient(135deg, rgba(99,102,241,0.15), rgba(168,85,247,0.15));
    border-radius: 20px;
    border: 1px solid rgba(99,102,241,0.25);
    display: flex; align-items: center; justify-content: center;
    font-size: 32px;
  }
  .empty-title {
    font-family: var(--display); font-weight: 700; font-size: 22px;
    margin-bottom: 8px;
    background: linear-gradient(90deg, var(--text), var(--accent2));
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }
  .empty-sub { color: var(--muted); font-size: 13px; line-height: 1.7; }
  .suggestion-chips { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 20px; }
  .chip {
    padding: 6px 14px;
    background: var(--surface2); border: 1px solid var(--border);
    border-radius: 999px; font-size: 12px; color: var(--muted);
    cursor: pointer; transition: all 0.2s;
  }
  .chip:hover { border-color: var(--accent); color: var(--accent2); background: rgba(99,102,241,0.07); }

  /* Messages */
  .msg { display: flex; gap: 12px; animation: msg-in 0.25s ease; }
  @keyframes msg-in { from { opacity:0; transform: translateY(8px); } to { opacity:1; transform:none; } }
  .msg.user { flex-direction: row-reverse; }
  .avatar {
    width: 30px; height: 30px; border-radius: 8px;
    flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    font-size: 14px;
  }
  .avatar.user { background: linear-gradient(135deg, var(--accent), #a855f7); }
  .avatar.ai { background: var(--surface2); border: 1px solid var(--border); }

  .bubble-wrap { max-width: 72%; display: flex; flex-direction: column; gap: 8px; }
  .msg.user .bubble-wrap { align-items: flex-end; }

  .bubble {
    padding: 12px 16px;
    border-radius: 12px;
    font-size: 13.5px; line-height: 1.7;
  }
  .bubble.user {
    background: linear-gradient(135deg, rgba(99,102,241,0.2), rgba(168,85,247,0.15));
    border: 1px solid rgba(99,102,241,0.25);
    color: var(--text);
    border-radius: 12px 4px 12px 12px;
  }
  .bubble.ai {
    background: var(--surface2);
    border: 1px solid var(--border);
    color: var(--text);
    border-radius: 4px 12px 12px 12px;
  }

  /* Sources */
  .sources-row { display: flex; flex-wrap: wrap; gap: 6px; }
  .source-tag {
    display: flex; align-items: center; gap: 5px;
    padding: 4px 10px;
    background: rgba(99,102,241,0.08); border: 1px solid rgba(99,102,241,0.2);
    border-radius: 6px; font-family: var(--mono); font-size: 10px; color: var(--accent2);
    cursor: pointer; transition: all 0.15s;
  }
  .source-tag:hover { background: rgba(99,102,241,0.16); }

  /* Metrics strip */
  .metrics-strip {
    display: flex; gap: 12px; flex-wrap: wrap;
  }
  .metric {
    display: flex; align-items: center; gap: 5px;
    font-family: var(--mono); font-size: 10px; color: var(--muted);
  }
  .metric span { color: var(--accent2); }

  /* Thinking anim */
  .thinking { display: flex; align-items: center; gap: 5px; padding: 14px 16px; }
  .dot-anim span {
    display: inline-block; width: 5px; height: 5px;
    background: var(--accent); border-radius: 50%;
    animation: bounce 1.1s infinite;
  }
  .dot-anim span:nth-child(2) { animation-delay: 0.15s; }
  .dot-anim span:nth-child(3) { animation-delay: 0.3s; }
  @keyframes bounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-6px)} }

  /* ── Input bar ── */
  .input-bar {
    padding: 14px 24px 18px;
    border-top: 1px solid var(--border);
    background: rgba(9,9,15,0.95);
    backdrop-filter: blur(16px);
  }
  .input-row {
    display: flex; align-items: flex-end; gap: 10px;
    background: var(--surface2);
    border: 1.5px solid var(--border);
    border-radius: 12px; padding: 10px 12px;
    transition: border-color 0.2s;
  }
  .input-row:focus-within { border-color: var(--accent); }
  .chat-input {
    flex: 1; background: none; border: none; outline: none;
    color: var(--text); font-family: var(--sans); font-size: 13.5px;
    resize: none; max-height: 120px; min-height: 20px; line-height: 1.5;
  }
  .chat-input::placeholder { color: var(--muted); }
  .send-btn {
    width: 34px; height: 34px;
    background: var(--accent); border: none; border-radius: 8px;
    color: #fff; cursor: pointer; font-size: 15px;
    display: flex; align-items: center; justify-content: center;
    transition: all 0.15s; flex-shrink: 0;
  }
  .send-btn:hover { background: #4f46e5; transform: scale(1.05); }
  .send-btn:disabled { opacity: 0.3; cursor: not-allowed; transform: none; }
  .input-hint { text-align: right; font-size: 10px; color: var(--muted); margin-top: 6px; font-family: var(--mono); }

  /* Toast */
  .toast-stack { position: fixed; bottom: 24px; right: 24px; display: flex; flex-direction: column; gap: 8px; z-index: 999; }
  .toast {
    padding: 10px 16px; border-radius: 10px; font-size: 12px;
    animation: toast-in 0.25s ease;
    display: flex; align-items: center; gap: 8px;
  }
  .toast.success { background: rgba(52,211,153,0.1); border: 1px solid rgba(52,211,153,0.3); color: var(--green); }
  .toast.error   { background: rgba(248,113,113,0.1); border: 1px solid rgba(248,113,113,0.3); color: var(--red); }
  .toast.info    { background: rgba(99,102,241,0.1);  border: 1px solid rgba(99,102,241,0.3);  color: var(--accent2); }
  @keyframes toast-in { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:none} }

  /* Progress bar */
  .progress-bar { height: 2px; background: var(--border); border-radius: 1px; overflow: hidden; margin-top: 6px; }
  .progress-fill { height: 100%; background: linear-gradient(90deg, var(--accent), #a855f7); transition: width 0.4s ease; }

  /* Eval panel */
  .eval-scores {
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
    margin-top: 8px;
  }
  .eval-score-box {
    text-align: center; padding: 10px;
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 8px;
  }
  .eval-score-val { font-family: var(--display); font-size: 22px; font-weight: 700; }
  .eval-score-lbl { font-size: 10px; color: var(--muted); margin-top: 2px; }
  .score-high { color: var(--green); }
  .score-mid  { color: var(--amber); }
  .score-low  { color: var(--red); }
`;

// ── Helpers ─────────────────────────────────────────────────────────────────
const scoreColor = (v) => v >= 0.8 ? "score-high" : v >= 0.6 ? "score-mid" : "score-low";

function useToast() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, type = "info") => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);
  return { toasts, add };
}

// ── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [docs, setDocs] = useState([]);
  const [urlInput, setUrlInput] = useState("");
  const [ingesting, setIngesting] = useState(false);
  const [ingestProgress, setIngestProgress] = useState(0);
  const [stats, setStats] = useState({ queries: 0, chunks: 0, avgLatency: 0 });
  const [dragOver, setDragOver] = useState(false);
  const chatEnd = useRef(null);
  const fileRef = useRef(null);
  const textareaRef = useRef(null);
  const { toasts, add: addToast } = useToast();

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const suggestions = [
    "Summarize the key findings",
    "What are the main risks mentioned?",
    "List all action items",
    "Who are the stakeholders?",
    "What are the next steps?",
  ];

  // ── Ingest PDF ─────────────────────────────────────────────────────────
  const ingestFile = async (file) => {
    if (!file || !file.name.endsWith(".pdf")) {
      addToast("Only PDF files are supported", "error"); return;
    }
    setIngesting(true); setIngestProgress(10);
    const form = new FormData();
    form.append("file", file);
    try {
      setIngestProgress(40);
      const res = await fetch(`${API}/ingest/pdf`, { method: "POST", body: form });
      setIngestProgress(80);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setDocs(d => [...d, { name: file.name, chunks: data.chunks_ingested, pages: data.pages, type: "pdf" }]);
      setStats(s => ({ ...s, chunks: s.chunks + data.chunks_ingested }));
      addToast(`✓ Ingested ${data.chunks_ingested} chunks from ${file.name}`, "success");
      setIngestProgress(100);
      setTimeout(() => setIngestProgress(0), 800);
    } catch (e) {
      addToast(e.message || "Ingestion failed", "error");
      setIngestProgress(0);
    } finally { setIngesting(false); }
  };

  // ── Ingest URL ─────────────────────────────────────────────────────────
  const ingestUrl = async () => {
    if (!urlInput.trim()) return;
    setIngesting(true); setIngestProgress(20);
    try {
      const res = await fetch(`${API}/ingest/url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput })
      });
      setIngestProgress(70);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setDocs(d => [...d, { name: urlInput, chunks: data.chunks_ingested, type: "url" }]);
      setStats(s => ({ ...s, chunks: s.chunks + data.chunks_ingested }));
      addToast(`✓ Ingested ${data.chunks_ingested} chunks from URL`, "success");
      setUrlInput("");
      setIngestProgress(100);
      setTimeout(() => setIngestProgress(0), 800);
    } catch (e) {
      addToast(e.message || "URL ingestion failed", "error");
      setIngestProgress(0);
    } finally { setIngesting(false); }
  };

  // ── Query ──────────────────────────────────────────────────────────────
  const sendQuery = async (q = input) => {
    const question = q.trim();
    if (!question || loading) return;
    setInput("");
    setMessages(m => [...m, { role: "user", content: question }]);
    setLoading(true);

    try {
      const t0 = performance.now();
      const res = await fetch(`${API}/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, top_k: 5 })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);

      const clientLatency = performance.now() - t0;
      setMessages(m => [...m, {
        role: "ai",
        content: data.answer,
        sources: data.sources,
        latency: data.latency_ms,
        tokens: data.tokens_used,
        session: data.session_id
      }]);
      setStats(s => ({
        queries: s.queries + 1,
        chunks: s.chunks,
        avgLatency: Math.round((s.avgLatency * s.queries + data.latency_ms) / (s.queries + 1))
      }));
    } catch (e) {
      addToast(e.message || "Query failed", "error");
      setMessages(m => [...m, { role: "ai", content: "⚠ Failed to get a response. Is the API running?", sources: [] }]);
    } finally { setLoading(false); }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendQuery(); }
  };

  // ── Drag & Drop ────────────────────────────────────────────────────────
  const handleDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) ingestFile(file);
  };

  return (
    <>
      <style>{CSS}</style>
      <div className="app-shell">

        {/* ── Topbar ── */}
        <header className="topbar">
          <div className="topbar-brand">
            <div className="topbar-logo">⚡</div>
            <span className="topbar-title">EnterpriseRAG</span>
          </div>
          <div className="topbar-right">
            <div className="status-pill">
              <div className="status-dot" />
              API Connected
            </div>
            <div className="status-pill" style={{ color: "var(--accent2)" }}>
              GPT-4o · Pinecone
            </div>
          </div>
        </header>

        {/* ── Sidebar ── */}
        <aside className="sidebar">
          {/* Ingest PDF */}
          <div>
            <div className="sidebar-section-title">Knowledge Base</div>
            <div
              className={`ingest-zone ${dragOver ? "drag-over" : ""}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
            >
              <div className="ingest-icon">📄</div>
              <div className="ingest-label">
                <strong>Drop PDF or click to upload</strong>
                Ingests into Pinecone vector store
              </div>
            </div>
            <input ref={fileRef} type="file" accept=".pdf" style={{ display: "none" }}
              onChange={e => e.target.files[0] && ingestFile(e.target.files[0])} />
            {ingestProgress > 0 && (
              <div className="progress-bar" style={{ marginTop: 8 }}>
                <div className="progress-fill" style={{ width: `${ingestProgress}%` }} />
              </div>
            )}
          </div>

          {/* Ingest URL */}
          <div>
            <div className="sidebar-section-title">Ingest URL</div>
            <div className="url-row">
              <input
                className="url-input"
                placeholder="https://docs.example.com/..."
                value={urlInput}
                onChange={e => setUrlInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && ingestUrl()}
              />
              <button className="btn btn-primary" onClick={ingestUrl} disabled={ingesting || !urlInput.trim()}>
                {ingesting ? "…" : "↑"}
              </button>
            </div>
          </div>

          {/* Docs list */}
          {docs.length > 0 && (
            <div>
              <div className="sidebar-section-title">Ingested Sources ({docs.length})</div>
              <div className="doc-list">
                {docs.map((d, i) => (
                  <div className="doc-item" key={i}>
                    <span className="doc-icon">{d.type === "pdf" ? "📄" : "🌐"}</span>
                    <span className="doc-name" title={d.name}>{d.name.split("/").pop()}</span>
                    <span className="doc-meta">{d.chunks}c</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stats */}
          <div style={{ marginTop: "auto" }}>
            <div className="sidebar-section-title">Session Stats</div>
            <div className="stat-grid">
              <div className="stat-box">
                <div className="stat-val">{stats.queries}</div>
                <div className="stat-lbl">Queries</div>
              </div>
              <div className="stat-box">
                <div className="stat-val">{stats.chunks}</div>
                <div className="stat-lbl">Chunks</div>
              </div>
              <div className="stat-box">
                <div className="stat-val">{stats.avgLatency || "—"}</div>
                <div className="stat-lbl">Avg ms</div>
              </div>
              <div className="stat-box">
                <div className="stat-val">{docs.length}</div>
                <div className="stat-lbl">Sources</div>
              </div>
            </div>
          </div>
        </aside>

        {/* ── Main ── */}
        <main className="main">
          <div className="chat-area">
            {messages.length === 0 ? (
              <div className="empty-state">
                <div className="empty-graphic">🧠</div>
                <div className="empty-title">Enterprise RAG Q&A</div>
                <div className="empty-sub">
                  Upload PDFs or paste a URL to build your knowledge base,<br />
                  then ask anything — grounded answers with citations.
                </div>
                <div className="suggestion-chips">
                  {suggestions.map(s => (
                    <div key={s} className="chip" onClick={() => sendQuery(s)}>{s}</div>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <div className={`msg ${m.role}`} key={i}>
                  <div className={`avatar ${m.role}`}>
                    {m.role === "user" ? "👤" : "⚡"}
                  </div>
                  <div className="bubble-wrap">
                    <div className={`bubble ${m.role}`}>{m.content}</div>
                    {m.role === "ai" && m.sources?.length > 0 && (
                      <div className="sources-row">
                        {m.sources.map((s, j) => (
                          <div className="source-tag" key={j} title={s.snippet}>
                            📎 {s.source?.split("/").pop() || "Source"}{s.page !== "N/A" ? ` p.${s.page}` : ""}
                          </div>
                        ))}
                      </div>
                    )}
                    {m.role === "ai" && (m.latency || m.tokens) && (
                      <div className="metrics-strip">
                        {m.latency && <div className="metric">⏱ <span>{m.latency}ms</span></div>}
                        {m.tokens  && <div className="metric">🪙 <span>{m.tokens} tokens</span></div>}
                        {m.session && <div className="metric">🔑 <span style={{fontFamily:"var(--mono)",fontSize:9}}>{m.session.slice(0,8)}…</span></div>}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="msg ai">
                <div className="avatar ai">⚡</div>
                <div className="bubble ai thinking">
                  <div className="dot-anim">
                    <span/><span/><span/>
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEnd} />
          </div>

          {/* Input bar */}
          <div className="input-bar">
            <div className="input-row">
              <textarea
                ref={textareaRef}
                className="chat-input"
                placeholder="Ask a question about your documents…"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                rows={1}
                style={{ height: "auto" }}
                onInput={e => {
                  e.target.style.height = "auto";
                  e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
                }}
              />
              <button className="send-btn" onClick={() => sendQuery()} disabled={loading || !input.trim()}>
                ↑
              </button>
            </div>
            <div className="input-hint">↵ Enter to send · Shift+↵ newline · MMR retrieval · GPT-4o</div>
          </div>
        </main>
      </div>

      {/* Toasts */}
      <div className="toast-stack">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === "success" ? "✓" : t.type === "error" ? "✕" : "ℹ"} {t.msg}
          </div>
        ))}
      </div>
    </>
  );
}
