import React, { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  MessageCircle,
  Send,
  Sparkles,
  Users,
  Trash2,
  Copy,
  Check,
  X,
  Upload,
  FileSpreadsheet,
  Search,
  CheckSquare,
  Square,
  ExternalLink,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";
import { normalizePhone, detectColumns, makeId, buildMessage, buildWaLink } from "./utils";

const DEFAULT_MESSAGE =
  "Hi {{name}},\n\nWe provide professional {{service}} services for local businesses.\n\nWe can help you build a strong online presence and reach more customers.\n\nIf you're interested, reply YES and we'll share the details.\n\nThank you!";

const MAX_SELECTION = 5;

export default function App() {
  const [customers, setCustomers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [service, setService] = useState("Website Development");
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [pendingImport, setPendingImport] = useState(null);
  const [notice, setNotice] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const fileInputRef = useRef(null);

  // -------------------------------------------------------------------
  // Notifications
  // -------------------------------------------------------------------
  function showNotice(type, text) {
    setNotice({ type, text, key: Date.now() });
    window.clearTimeout(showNotice._t);
    showNotice._t = window.setTimeout(() => setNotice(null), 5000);
  }

  // -------------------------------------------------------------------
  // File import
  // -------------------------------------------------------------------
  function handleFileChange(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    parseFile(file);
    e.target.value = "";
  }

  function parseFile(file) {
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        let rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

        let headers = [];
        if (rows.length > 0) {
          headers = Object.keys(rows[0]);
        } else {
          const raw = XLSX.utils.sheet_to_json(sheet, { header: 1 });
          headers = raw && raw[0] ? raw[0] : [];
          rows = [];
        }

        if (headers.length === 0) {
          showNotice("error", "Could not read this file. Please upload a valid Excel or CSV file.");
          return;
        }

        const { nameColumn, phoneColumn } = detectColumns(headers);

        setPendingImport({
          fileName: file.name,
          headers,
          rows,
          nameColumn: nameColumn || headers[0],
          phoneColumn: phoneColumn || (headers[1] || headers[0]),
        });
      } catch (err) {
        showNotice("error", "Could not read this file. Please upload a valid Excel or CSV file.");
      }
    };
    reader.onerror = () => {
      showNotice("error", "Could not read this file. Please upload a valid Excel or CSV file.");
    };
    reader.readAsArrayBuffer(file);
  }

  function commitImport() {
    if (!pendingImport) return;
    const { nameColumn, phoneColumn, rows } = pendingImport;

    if (!nameColumn || !phoneColumn) {
      showNotice("error", "Please select both Name and Phone columns.");
      return;
    }

    const existingPhones = new Set(customers.map((c) => c.phone));
    const newLeads = [];
    let skipped = 0;

    for (const row of rows) {
      const rawName = String(row[nameColumn] ?? "").trim();
      const rawPhone = String(row[phoneColumn] ?? "").trim();

      if (!rawName && !rawPhone) {
        skipped += 1;
        continue;
      }
      if (!rawPhone) {
        skipped += 1;
        continue;
      }

      const { phone, valid, reason } = normalizePhone(rawPhone);

      if (existingPhones.has(phone)) {
        skipped += 1;
        continue;
      }
      existingPhones.add(phone);

      newLeads.push({
        id: makeId(),
        name: rawName || "Unnamed business",
        rawPhone,
        phone,
        valid,
        reason,
        service,
        status: "ready",
      });
    }

    setCustomers((prev) => [...prev, ...newLeads]);
    setPendingImport(null);

    if (newLeads.length === 0) {
      showNotice("error", `No new leads found. ${skipped} blank/duplicate rows skipped.`);
    } else {
      showNotice(
        "success",
        `Added ${newLeads.length} new lead${newLeads.length === 1 ? "" : "s"}.${
          skipped > 0 ? ` ${skipped} blank/duplicate rows skipped.` : ""
        }`
      );
    }
  }

  function cancelImport() {
    setPendingImport(null);
  }

  // -------------------------------------------------------------------
  // Service / message propagation
  // -------------------------------------------------------------------
  function handleServiceChange(value) {
    setService(value);
    setCustomers((prev) => prev.map((c) => ({ ...c, service: value })));
  }

  // -------------------------------------------------------------------
  // Selection
  // -------------------------------------------------------------------
  function toggleSelect(id) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= MAX_SELECTION) {
        showNotice("error", "You can select a maximum of 5 leads at a time.");
        return prev;
      }
      return [...prev, id];
    });
  }

  function selectFirstFive() {
    const eligible = customers.filter((c) => c.valid && c.status !== "sent");
    setSelectedIds(eligible.slice(0, MAX_SELECTION).map((c) => c.id));
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  // -------------------------------------------------------------------
  // WhatsApp actions
  // -------------------------------------------------------------------
  function openWhatsApp(lead) {
    const text = buildMessage(message, lead.name, lead.service || service);
    const link = buildWaLink(lead.phone, text);
    window.open(link, "_blank", "noopener,noreferrer");
    setCustomers((prev) =>
      prev.map((c) => (c.id === lead.id && c.status === "ready" ? { ...c, status: "opened" } : c))
    );
  }

  function markSent(id) {
    setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, status: "sent" } : c)));
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  }

  function copyLink(lead) {
    const text = buildMessage(message, lead.name, lead.service || service);
    const link = buildWaLink(lead.phone, text);
    navigator.clipboard
      .writeText(link)
      .then(() => {
        setCopiedId(lead.id);
        window.setTimeout(() => setCopiedId(null), 1500);
      })
      .catch(() => showNotice("error", "Could not copy the link. Please copy it manually."));
  }

  function deleteLead(id) {
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  }

  function clearAll() {
    setCustomers([]);
    setSelectedIds([]);
    setPendingImport(null);
    setNotice(null);
  }

  function confirmBatchSend() {
    setConfirmOpen(false);
    const selectedLeads = customers.filter((c) => selectedIds.includes(c.id));

    // Open every tab synchronously, in the same click-handling tick. Browsers only
    // allow multiple new tabs from a single user action when window.open() runs
    // synchronously — wrapping later calls in setTimeout makes browsers treat them
    // as not user-initiated, so they get silently blocked as popups.
    let blockedCount = 0;
    selectedLeads.forEach((lead) => {
      const text = buildMessage(message, lead.name, lead.service || service);
      const link = buildWaLink(lead.phone, text);
      const win = window.open(link, "_blank", "noopener,noreferrer");
      if (!win) blockedCount += 1;
    });

    setCustomers((prev) =>
      prev.map((c) => (selectedIds.includes(c.id) && c.status === "ready" ? { ...c, status: "opened" } : c))
    );

    const openedCount = selectedLeads.length - blockedCount;

    if (blockedCount > 0) {
      showNotice(
        "error",
        `${openedCount} of ${selectedLeads.length} chats opened. ${blockedCount} ${
          blockedCount === 1 ? "was" : "were"
        } blocked by your browser's popup blocker — allow popups for this site and try again, or use the WhatsApp button on each row instead.`
      );
    } else {
      showNotice(
        "success",
        `${selectedLeads.length} WhatsApp chat${
          selectedLeads.length === 1 ? "" : "s"
        } opened. Press Send manually in each chat, then mark them as Sent.`
      );
    }
  }

  function startBatchSend() {
    if (selectedIds.length === 0) {
      showNotice("error", "No valid unsent leads selected.");
      return;
    }
    setConfirmOpen(true);
  }

  // -------------------------------------------------------------------
  // Derived data
  // -------------------------------------------------------------------
  const stats = useMemo(() => {
    const total = customers.length;
    const ready = customers.filter((c) => c.valid && c.status === "ready").length;
    const opened = customers.filter((c) => c.valid && c.status === "opened").length;
    const sent = customers.filter((c) => c.status === "sent").length;
    return { total, ready, opened, sent };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (filter === "invalid" && c.valid) return false;
      if (filter === "ready" && !(c.valid && c.status === "ready")) return false;
      if (filter === "opened" && !(c.valid && c.status === "opened")) return false;
      if (filter === "sent" && c.status !== "sent") return false;

      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.rawPhone.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    });
  }, [customers, search, filter]);

  const previewName = customers[0]?.name || "Sri Lakshmi Stores";
  const previewMessage = buildMessage(message, previewName, service);

  const selectedLeads = customers.filter((c) => selectedIds.includes(c.id));

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark">
              <MessageCircle size={20} strokeWidth={2.25} />
            </span>
            <div className="brand-text">
              <span className="brand-title">WhatsApp Outreach</span>
              <span className="brand-sub">Local business messenger · V3</span>
            </div>
          </div>
          <div className="badge">
            <Sparkles size={14} />
            No WhatsApp API required
          </div>
        </div>
      </header>

      <main className="shell">
        <section className="hero">
          <span className="hero-eyebrow">V3 · Batch outreach</span>
          <h1 className="hero-title">
            Upload your leads.
            <br />
            Reach five businesses at a time.
          </h1>
          <p className="hero-copy">
            Import your Excel or CSV, automatically detect phone numbers, select up to five
            leads and open their personalized WhatsApp chats.
          </p>
        </section>

        {notice && (
          <div className={`notice notice-${notice.type}`} key={notice.key}>
            {notice.type === "success" ? <Check size={16} /> : <X size={16} />}
            <span>{notice.text}</span>
          </div>
        )}

        <section className="card upload-card">
          <div className="card-head">
            <FileSpreadsheet size={18} />
            <h2>Upload customer Excel / CSV</h2>
          </div>
          <p className="card-hint">Supported: .xlsx, .xls, .csv</p>
          <p className="card-hint">Upload multiple files — new leads are added to the existing list.</p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
          <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
            <Upload size={16} />
            Choose file
          </button>
        </section>

        {pendingImport && (
          <section className="card">
            <div className="card-head">
              <FileSpreadsheet size={18} />
              <h2>Column detection</h2>
            </div>
            <p className="card-hint">{pendingImport.fileName}</p>

            <div className="field-grid">
              <label className="field">
                <span>Customer / Business Name</span>
                <select
                  value={pendingImport.nameColumn || ""}
                  onChange={(e) =>
                    setPendingImport((p) => ({ ...p, nameColumn: e.target.value }))
                  }
                >
                  {pendingImport.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Phone / Mobile Number</span>
                <select
                  value={pendingImport.phoneColumn || ""}
                  onChange={(e) =>
                    setPendingImport((p) => ({ ...p, phoneColumn: e.target.value }))
                  }
                >
                  {pendingImport.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="row-actions">
              <button className="btn btn-ghost" onClick={cancelImport}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={commitImport}>
                Add leads
              </button>
            </div>
          </section>
        )}

        <section className="card">
          <div className="card-head">
            <MessageCircle size={18} />
            <h2>Message template</h2>
          </div>

          <div className="placeholder-row">
            <code>{"{{name}}"}</code>
            <code>{"{{service}}"}</code>
          </div>

          <label className="field">
            <span>Service</span>
            <input
              type="text"
              value={service}
              onChange={(e) => handleServiceChange(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Message</span>
            <textarea
              rows={7}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </label>

          <div className="preview-block">
            <span className="preview-label">Live preview</span>
            <div className="chat-bubble">
              {previewMessage.split("\n").map((line, i) => (
                <span key={i}>
                  {line}
                  <br />
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="card batch-info">
          <div className="card-head">
            <Users size={18} />
            <h2>V3 batch outreach</h2>
          </div>
          <p className="card-hint">
            Select up to 5 valid leads at once. WhatsApp chats will open with personalized
            messages. You must press Send manually in WhatsApp, then click Mark Sent in this app.
          </p>
        </section>

        <section className="card leads-card">
          <div className="stats-row">
            <div className="stat">
              <span className="stat-num">{stats.total}</span>
              <span className="stat-label">Total</span>
            </div>
            <div className="stat">
              <span className="stat-num">{stats.ready}</span>
              <span className="stat-label">Ready</span>
            </div>
            <div className="stat">
              <span className="stat-num">{stats.opened}</span>
              <span className="stat-label">Opened</span>
            </div>
            <div className="stat">
              <span className="stat-num">{stats.sent}</span>
              <span className="stat-label">Sent</span>
            </div>
          </div>

          <div className="toolbar">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search name or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select className="filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All</option>
              <option value="ready">Ready</option>
              <option value="opened">Opened</option>
              <option value="sent">Sent</option>
              <option value="invalid">Invalid</option>
            </select>

            <div className="toolbar-spacer" />

            <button className="btn btn-ghost" onClick={selectFirstFive} disabled={customers.length === 0}>
              <CheckSquare size={16} />
              Select 5
            </button>
            <button className="btn btn-ghost" onClick={clearSelection} disabled={selectedIds.length === 0}>
              <Square size={16} />
              Clear selection
            </button>
            <button className="btn btn-danger-outline" onClick={clearAll} disabled={customers.length === 0}>
              <Trash2 size={16} />
              Clear
            </button>
          </div>

          {customers.length === 0 ? (
            <div className="empty-state">
              <Users size={32} />
              <h3>No leads imported yet</h3>
              <p>Upload your Excel/CSV above.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="lead-table">
                <thead>
                  <tr>
                    <th className="col-select">Select</th>
                    <th>Business</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th className="col-action">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((lead) => {
                    const selectable = lead.valid && lead.status !== "sent";
                    const isSelected = selectedIds.includes(lead.id);
                    return (
                      <tr key={lead.id} className={isSelected ? "row-selected" : ""}>
                        <td>
                          <button
                            className="checkbox-btn"
                            disabled={!selectable}
                            onClick={() => toggleSelect(lead.id)}
                            aria-label={isSelected ? "Deselect lead" : "Select lead"}
                          >
                            {isSelected ? <CheckSquare size={18} /> : <Square size={18} />}
                          </button>
                        </td>
                        <td>
                          <div className="lead-name">{lead.name}</div>
                          {!lead.valid && (
                            <div className="lead-reason">
                              <AlertTriangle size={12} />
                              {lead.reason}
                            </div>
                          )}
                        </td>
                        <td className="lead-phone">{lead.rawPhone}</td>
                        <td>
                          <StatusBadge lead={lead} />
                        </td>
                        <td>
                          <div className="action-cell">
                            {lead.valid && lead.status !== "sent" && (
                              <button className="btn btn-whatsapp btn-sm" onClick={() => openWhatsApp(lead)}>
                                <MessageCircle size={14} />
                                WhatsApp
                              </button>
                            )}
                            {lead.status === "opened" && (
                              <button className="btn btn-primary btn-sm" onClick={() => markSent(lead.id)}>
                                <Check size={14} />
                                Mark Sent
                              </button>
                            )}
                            {lead.valid && lead.status !== "sent" && (
                              <button className="btn btn-ghost btn-sm" onClick={() => copyLink(lead)}>
                                {copiedId === lead.id ? <Check size={14} /> : <Copy size={14} />}
                                {copiedId === lead.id ? "Copied" : "Copy"}
                              </button>
                            )}
                            <button className="btn btn-ghost btn-sm btn-icon-only" onClick={() => deleteLead(lead.id)} aria-label="Delete lead">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card info-card">
          <h3>Phone number cleaning</h3>
          <ul className="clean-list">
            <li>
              <code>098433 76077</code> → <code>9843376077</code> → <code>919843376077</code>
            </li>
            <li>
              <code>+91 9843376077</code> → <code>919843376077</code>
            </li>
            <li>
              <code>9843376077</code> → <code>919843376077</code>
            </li>
          </ul>
        </section>

        <section className="snaro">
          <h2>An initiative by SNARO</h2>
          <p>
            Helping local businesses build a stronger digital presence through simple and
            affordable technology solutions.
          </p>
          <a
            className="btn btn-snaro"
            href="https://snaro.free.nf/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Visit Us
            <ArrowUpRight size={16} />
          </a>
        </section>
      </main>

      <footer className="footer">
        <span>WhatsApp Outreach V3</span>
        <span>WhatsApp opens the chat; you press Send manually.</span>
      </footer>

      {selectedIds.length > 0 && (
        <div className="dock">
          <div className="dock-inner">
            <span className="dock-count">
              {selectedIds.length} of {MAX_SELECTION} selected
            </span>
            <button className="btn btn-whatsapp" onClick={startBatchSend}>
              <Send size={16} />
              Send {selectedIds.length} Lead{selectedIds.length === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div className="modal-overlay" onClick={() => setConfirmOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon">
              <MessageCircle size={22} />
            </div>
            <h3>Send to {selectedLeads.length} lead{selectedLeads.length === 1 ? "" : "s"}?</h3>
            <p>
              WhatsApp chats will open in separate browser tabs with the personalized messages
              already filled in.
            </p>
            <p className="modal-warn">You must press Send manually in each WhatsApp chat.</p>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setConfirmOpen(false)}>
                Cancel
              </button>
              <button className="btn btn-whatsapp" onClick={confirmBatchSend}>
                <ExternalLink size={16} />
                Open {selectedLeads.length} Chat{selectedLeads.length === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ lead }) {
  if (!lead.valid) {
    return <span className="badge-status badge-invalid">Invalid</span>;
  }
  if (lead.status === "sent") {
    return (
      <span className="badge-status badge-sent">
        <Check size={12} /> Sent
      </span>
    );
  }
  if (lead.status === "opened") {
    return <span className="badge-status badge-opened">Opened</span>;
  }
  return <span className="badge-status badge-ready">Ready</span>;
}
