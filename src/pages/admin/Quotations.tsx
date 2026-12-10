import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Plus,
  Trash2,
  Save,
  Printer,
  FileSpreadsheet,
  Search,
  RefreshCw,
  Building2,
  CheckCircle2,
  Loader2,
  Eye,
  Edit3,
  ShieldCheck,
} from "lucide-react";
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePlatform } from "@/context/PlatformContext";
import DashboardSidebar from "@/components/DashboardSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface QuotationItem {
  id: string;
  title: string;
  marketPrice: number;
  ourPrice: number;
}

interface MaintenancePlan {
  enabled: boolean;
  title: string;
  marketPrice: number;
  ourPrice: number;
  notes: string;
}

interface QuotationDoc {
  id?: string;
  quotationId: string;
  issueDate: string;
  validUntil: string;
  startDate: string;
  deliveryDate: string;
  projectType: string;
  title: string;
  description: string;
  companyName: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  currency: "INR" | "USD";
  items: QuotationItem[];
  maintenance: MaintenancePlan;
  advancePercent: number;
  agreementTerms: string;
  updatedAt: string;
}

const inputCls =
  "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white placeholder:text-white/40 text-sm focus:outline-none focus:border-teal-400/50";
const selectCls =
  "w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white text-sm focus:outline-none focus:border-teal-400/50";

const generateQuotationId = () => {
  const year = new Date().getFullYear();
  const rand = Math.floor(100 + Math.random() * 900);
  return `HM-QT-${year}-${rand}`;
};

const addDaysIso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const DEFAULT_AGREEMENT_TERMS = `1. Payment Schedule: 50% advance payment before project kickoff and 50% final payment before final project handover & source/deployment transfer.
2. Scope & Revisions: Covers all modules listed in the quotation. Additional feature requests outside scope will be estimated separately.
3. Intellectual Property: Full source code & deployment ownership transfers to the client upon 100% completion of payment.
4. Annual Maintenance: Yearly maintenance (optional/included as tabled) covers server monitoring, security patches, bug fixes, and minor updates.`;

const createEmptyQuotation = (): QuotationDoc => ({
  quotationId: generateQuotationId(),
  issueDate: new Date().toISOString().slice(0, 10),
  validUntil: addDaysIso(15),
  startDate: new Date().toISOString().slice(0, 10),
  deliveryDate: addDaysIso(30),
  projectType: "Web Application",
  title: "",
  description: "",
  companyName: "",
  clientName: "",
  clientEmail: "",
  clientPhone: "",
  currency: "INR",
  items: [
    { id: crypto.randomUUID(), title: "UI/UX Design & Architecture", marketPrice: 15000, ourPrice: 8000 },
    { id: crypto.randomUUID(), title: "Frontend & Backend Development", marketPrice: 45000, ourPrice: 25000 },
    { id: crypto.randomUUID(), title: "Cloud Deployment & Security Setup", marketPrice: 12000, ourPrice: 7000 },
  ],
  maintenance: {
    enabled: true,
    title: "Yearly Maintenance, Support & Server Monitoring (1 Year)",
    marketPrice: 24000,
    ourPrice: 12000,
    notes: "Includes uptime monitoring, SSL & security updates, backups, and bug fixes.",
  },
  advancePercent: 50,
  agreementTerms: DEFAULT_AGREEMENT_TERMS,
  updatedAt: new Date().toISOString(),
});

function formatMoney(amount: number, currency: "INR" | "USD") {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === "USD") {
    return `$${safe.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  }
  return `₹${safe.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

const InstagramLogo = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const WhatsAppLogo = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.77 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.2-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36.19 0 .38 0 .55.01.18.01.42-.07.65.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.2-.15.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.1.98 2.02 1.28 2.31 1.43.29.14.46.12.63-.07.17-.2.72-.84.91-1.13.19-.29.39-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z" />
  </svg>
);

const FounderSignatureSvg = () => (
  <svg viewBox="0 0 210 56" className="w-40 h-11 text-slate-900" fill="none" aria-label="Founder Signature">
    <path
      d="M12 42 C18 14, 34 8, 36 22 C38 35, 16 34, 24 28 C35 20, 48 26, 54 36 C59 44, 65 24, 72 26 C78 28, 76 39, 84 36 C91 33, 96 22, 102 33 C106 40, 114 25, 120 29 C125 32, 130 14, 136 12 C139 11, 132 38, 138 38 C144 38, 152 25, 158 29 C163 32, 168 24, 174 31 C179 37, 190 27, 198 29"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 47 C62 43, 126 42, 194 45"
      stroke="#0f766e"
      strokeWidth="1.4"
      strokeLinecap="round"
      opacity="0.75"
    />
  </svg>
);

const HackMatesStampSvg = ({ date }: { date: string }) => (
  <svg viewBox="0 0 140 140" className="w-28 h-28 -rotate-6 select-none" aria-label="HackMates Official Stamp">
    <defs>
      <path id="stampTopArc" d="M 24,70 A 46,46 0 1,1 116,70" />
      <path id="stampBottomArc" d="M 118,74 A 48,48 0 1,1 22,74" />
    </defs>
    <circle cx="70" cy="70" r="64" fill="none" stroke="#0f766e" strokeWidth="2.5" opacity="0.88" />
    <circle cx="70" cy="70" r="58" fill="none" stroke="#0f766e" strokeWidth="1" strokeDasharray="3 2" opacity="0.75" />
    <circle cx="70" cy="70" r="36" fill="none" stroke="#0f766e" strokeWidth="1.4" opacity="0.85" />
    <text fill="#0f766e" fontSize="9.5" fontWeight="700" fontFamily="monospace" letterSpacing="1.6">
      <textPath href="#stampTopArc" startOffset="50%" textAnchor="middle">
        HACKMATES • OFFICIAL
      </textPath>
    </text>
    <text fill="#0f766e" fontSize="7.5" fontWeight="700" fontFamily="monospace" letterSpacing="1.1">
      <textPath href="#stampBottomArc" startOffset="50%" textAnchor="middle">
        UDYAM-MH-26-1146095
      </textPath>
    </text>
    <text x="70" y="61" textAnchor="middle" fill="#0f766e" fontSize="8.5" fontWeight="800" fontFamily="monospace">
      APPROVED
    </text>
    <line x1="42" y1="67" x2="98" y2="67" stroke="#0f766e" strokeWidth="1" opacity="0.7" />
    <text x="70" y="79" textAnchor="middle" fill="#0f766e" fontSize="7.5" fontWeight="700" fontFamily="monospace">
      {date || "2026"}
    </text>
    <text x="70" y="90" textAnchor="middle" fill="#0f766e" fontSize="6.5" fontWeight="600" fontFamily="monospace">
      FOUNDER SEAL
    </text>
  </svg>
);

const AdminQuotations = () => {
  const { loading, sessionUser, logout } = usePlatform();
  const [savedQuotations, setSavedQuotations] = useState<QuotationDoc[]>([]);
  const [form, setForm] = useState<QuotationDoc>(createEmptyQuotation);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [activeView, setActiveView] = useState<"split" | "edit" | "preview">("split");

  useEffect(() => {
    if (!sessionUser) return;
    const unsub = onSnapshot(collection(db, "quotations"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as QuotationDoc));
      setSavedQuotations(list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")));
    });
    return () => unsub();
  }, [sessionUser]);

  const filteredSaved = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return savedQuotations;
    return savedQuotations.filter(
      (item) =>
        item.quotationId.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.companyName.toLowerCase().includes(q) ||
        item.clientName.toLowerCase().includes(q),
    );
  }, [savedQuotations, search]);

  const totals = useMemo(() => {
    const marketTotal = form.items.reduce((sum, item) => sum + (Number(item.marketPrice) || 0), 0);
    const ourTotal = form.items.reduce((sum, item) => sum + (Number(item.ourPrice) || 0), 0);
    const savings = Math.max(0, marketTotal - ourTotal);
    const savingsPct = marketTotal > 0 ? Math.round((savings / marketTotal) * 100) : 0;

    const advancePct = Math.min(100, Math.max(0, Number(form.advancePercent) || 50));
    const handoverPct = 100 - advancePct;
    const advanceAmount = (ourTotal * advancePct) / 100;
    const handoverAmount = (ourTotal * handoverPct) / 100;

    const maintMarket = form.maintenance.enabled ? Number(form.maintenance.marketPrice) || 0 : 0;
    const maintOur = form.maintenance.enabled ? Number(form.maintenance.ourPrice) || 0 : 0;
    const maintSavings = Math.max(0, maintMarket - maintOur);

    return {
      marketTotal,
      ourTotal,
      savings,
      savingsPct,
      advancePct,
      handoverPct,
      advanceAmount,
      handoverAmount,
      maintMarket,
      maintOur,
      maintSavings,
    };
  }, [form.items, form.advancePercent, form.maintenance]);

  if (!loading && !sessionUser) return <Navigate to="/login" replace />;
  if (!loading && sessionUser?.role !== "Admin") return <Navigate to="/login" replace />;
  if (!sessionUser) return null;

  const handleAddItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { id: crypto.randomUUID(), title: "", marketPrice: 0, ourPrice: 0 }],
    }));
  };

  const handleUpdateItem = (id: string, patch: Partial<QuotationItem>) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const handleRemoveItem = (id: string) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((item) => item.id !== id) : prev.items,
    }));
  };

  const handleNewQuotation = () => {
    setEditingDocId(null);
    setForm(createEmptyQuotation());
    setStatusMsg(null);
  };

  const handleLoadQuotation = (q: QuotationDoc) => {
    setEditingDocId(q.id || null);
    setForm({
      ...createEmptyQuotation(),
      ...q,
      items: q.items?.length ? q.items : createEmptyQuotation().items,
      maintenance: q.maintenance || createEmptyQuotation().maintenance,
    });
    setStatusMsg(null);
  };

  const handleSave = async () => {
    if (!form.quotationId.trim() || !form.title.trim() || !form.companyName.trim()) {
      setStatusMsg({
        type: "error",
        text: "Please enter Quotation ID, Project Title, and Company Name before saving.",
      });
      return;
    }

    setSaving(true);
    setStatusMsg(null);
    try {
      const payload: Omit<QuotationDoc, "id"> = {
        quotationId: form.quotationId.trim().toUpperCase(),
        issueDate: form.issueDate,
        validUntil: form.validUntil,
        startDate: form.startDate,
        deliveryDate: form.deliveryDate,
        projectType: form.projectType,
        title: form.title.trim(),
        description: form.description.trim(),
        companyName: form.companyName.trim(),
        clientName: form.clientName.trim(),
        clientEmail: form.clientEmail.trim(),
        clientPhone: form.clientPhone.trim(),
        currency: form.currency,
        items: form.items.map((it) => ({
          id: it.id,
          title: it.title.trim() || "Untitled Module",
          marketPrice: Number(it.marketPrice) || 0,
          ourPrice: Number(it.ourPrice) || 0,
        })),
        maintenance: {
          enabled: form.maintenance.enabled,
          title: form.maintenance.title.trim() || "Yearly Maintenance",
          marketPrice: Number(form.maintenance.marketPrice) || 0,
          ourPrice: Number(form.maintenance.ourPrice) || 0,
          notes: form.maintenance.notes.trim(),
        },
        advancePercent: Number(form.advancePercent) || 50,
        agreementTerms: form.agreementTerms,
        updatedAt: new Date().toISOString(),
      };

      if (editingDocId) {
        await updateDoc(doc(db, "quotations", editingDocId), payload);
        setStatusMsg({ type: "success", text: `Updated quotation ${payload.quotationId}` });
      } else {
        const ref = await addDoc(collection(db, "quotations"), payload);
        setEditingDocId(ref.id);
        setStatusMsg({ type: "success", text: `Saved quotation ${payload.quotationId}` });
      }
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save quotation.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, "quotations", id));
      if (editingDocId === id) {
        handleNewQuotation();
      }
      setStatusMsg({ type: "success", text: "Quotation deleted." });
    } catch {
      setStatusMsg({ type: "error", text: "Failed to delete quotation." });
    } finally {
      setDeletingId(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="quotation-print-root min-h-screen bg-background relative overflow-x-hidden flex">
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 10mm;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            overflow: visible !important;
          }
          .no-print,
          .no-print * {
            display: none !important;
          }
          .quotation-print-root,
          .quotation-print-content,
          .quotation-print-main,
          .quotation-print-grid,
          .quotation-print-wrapper {
            display: block !important;
            position: static !important;
            width: 100% !important;
            max-width: 100% !important;
            min-height: 0 !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
            background: #ffffff !important;
          }
          .quotation-print-area {
            display: block !important;
            position: relative !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
            background: #ffffff !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
          }
          .quotation-watermark {
            position: fixed !important;
            inset: 0 !important;
          }
          .print-page-break {
            break-before: page !important;
            page-break-before: always !important;
            padding-top: 6mm !important;
          }
          .print-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      <div className="no-print shrink-0">
        <DashboardSidebar
          role="Admin"
          userName={sessionUser.name}
          onLogout={logout}
          activeSection="quotations"
          onSectionChange={() => {}}
        />
      </div>

      <div className="quotation-print-content flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="border-b border-white/10 bg-slate-950/70 backdrop-blur-xl sticky top-0 z-20 no-print">
          <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 pl-12 lg:pl-0">
              <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold font-display text-white">Client Quotations</h1>
                <p className="text-xs text-white/50">
                  Create software, web & mobile app proposals with Market vs. HackMates pricing
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden lg:flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5 mr-2">
                <button
                  type="button"
                  onClick={() => setActiveView("split")}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    activeView === "split" ? "bg-teal-500/20 text-teal-300" : "text-white/60 hover:text-white"
                  }`}
                >
                  Split View
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("edit")}
                  className={`px-2.5 py-1 text-xs rounded-md flex items-center gap-1 transition-colors ${
                    activeView === "edit" ? "bg-teal-500/20 text-teal-300" : "text-white/60 hover:text-white"
                  }`}
                >
                  <Edit3 className="w-3 h-3" /> Editor
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("preview")}
                  className={`px-2.5 py-1 text-xs rounded-md flex items-center gap-1 transition-colors ${
                    activeView === "preview" ? "bg-teal-500/20 text-teal-300" : "text-white/60 hover:text-white"
                  }`}
                >
                  <Eye className="w-3 h-3" /> Preview
                </button>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleNewQuotation}
                className="border-white/15 bg-white/5 text-white hover:bg-white/10"
              >
                <Plus className="w-4 h-4 mr-1" /> New
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSave}
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Save className="w-4 h-4 mr-1" />}
                {editingDocId ? "Update" : "Save"}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handlePrint}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <Printer className="w-4 h-4 mr-1" /> Save as PDF
              </Button>
            </div>
          </div>
        </header>

        <main className="quotation-print-main flex-1 p-4 sm:p-6 space-y-6">
          {/* Status Banner */}
          {statusMsg && (
            <div
              className={`no-print rounded-xl px-4 py-3 text-sm border flex items-center justify-between ${
                statusMsg.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-red-500/10 border-red-500/30 text-red-300"
              }`}
            >
              <span>{statusMsg.text}</span>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                className="text-xs opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Saved Quotations Strip */}
          <Card className="border-white/10 bg-white/5 text-white no-print">
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">Saved Quotations ({savedQuotations.length})</span>
                  <Badge variant="outline" className="border-teal-500/30 text-teal-300 text-[11px]">
                    Cloud Synced
                  </Badge>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ID, company, title..."
                    className="w-full rounded-lg border border-white/10 bg-white/5 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-teal-400/50"
                  />
                </div>
              </div>

              {filteredSaved.length === 0 ? (
                <p className="text-xs text-white/45 py-1">
                  No saved quotations yet. Fill the form below and click Save to store client quotations.
                </p>
              ) : (
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {filteredSaved.map((q) => {
                    const isSelected = editingDocId === q.id;
                    const qOurTotal = (q.items || []).reduce((s, it) => s + (Number(it.ourPrice) || 0), 0);
                    return (
                      <div
                        key={q.id}
                        onClick={() => handleLoadQuotation(q)}
                        className={`min-w-[230px] max-w-[260px] shrink-0 rounded-xl p-3 border cursor-pointer transition-all ${
                          isSelected
                            ? "border-teal-400/60 bg-teal-500/10"
                            : "border-white/10 bg-white/[0.03] hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono text-[11px] text-teal-300 font-semibold truncate">
                            {q.quotationId}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (q.id) handleDelete(q.id);
                            }}
                            disabled={deletingId === q.id}
                            className="text-white/40 hover:text-red-400 transition-colors"
                            title="Delete quotation"
                          >
                            {deletingId === q.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <p className="text-xs font-semibold text-white truncate">{q.companyName || "Unnamed Company"}</p>
                        <p className="text-[11px] text-white/60 truncate">{q.title || "Untitled Project"}</p>
                        <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-emerald-400">
                          <span>{formatMoney(qOurTotal, q.currency || "INR")}</span>
                          <span className="text-white/40">{q.issueDate}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Main Workspace: Editor + Printable Preview */}
          <div
            className={`quotation-print-grid grid gap-6 ${
              activeView === "split" ? "grid-cols-1 xl:grid-cols-12" : "grid-cols-1"
            }`}
          >
            {/* LEFT: Builder / Editor */}
            {activeView !== "preview" && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className={`${activeView === "split" ? "xl:col-span-6" : "max-w-4xl mx-auto w-full"} space-y-5 no-print`}
              >
                {/* 1. Project & Client Details */}
                <Card className="border-white/10 bg-white/5 text-white">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold font-display uppercase tracking-wider text-teal-300 flex items-center gap-2">
                        <Building2 className="w-4 h-4" /> Quotation & Client Details
                      </h2>
                      <select
                        value={form.currency}
                        onChange={(e) => setForm({ ...form, currency: e.target.value as "INR" | "USD" })}
                        className="rounded-md border border-white/10 bg-slate-900 px-2.5 py-1 text-xs text-white"
                      >
                        <option value="INR">INR (₹)</option>
                        <option value="USD">USD ($)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-white/60 block mb-1">Quotation ID *</label>
                        <div className="flex gap-1.5">
                          <input
                            value={form.quotationId}
                            onChange={(e) => setForm({ ...form, quotationId: e.target.value })}
                            placeholder="HM-QT-2026-001"
                            className={inputCls}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => setForm({ ...form, quotationId: generateQuotationId() })}
                            className="border-white/10 bg-white/5 text-white hover:bg-white/10 shrink-0"
                            title="Generate new Quotation ID"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div>
                        <label className="text-xs text-white/60 block mb-1">Project Category</label>
                        <select
                          value={form.projectType}
                          onChange={(e) => setForm({ ...form, projectType: e.target.value })}
                          className={selectCls}
                        >
                          <option value="Web Application">Web Application</option>
                          <option value="Mobile App (Android / iOS)">Mobile App (Android / iOS)</option>
                          <option value="Web + Mobile App">Web + Mobile App</option>
                          <option value="Custom Enterprise Software">Custom Enterprise Software</option>
                          <option value="E-Governance / Civic Portal">E-Governance / Civic Portal</option>
                          <option value="AI / SaaS Platform">AI / SaaS Platform</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs text-white/60 block mb-1">Issue Date</label>
                        <input
                          type="date"
                          value={form.issueDate}
                          onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="text-xs text-white/60 block mb-1">Valid Until</label>
                        <input
                          type="date"
                          value={form.validUntil}
                          onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="text-xs text-white/60 block mb-1">Date of Start</label>
                        <input
                          type="date"
                          value={form.startDate}
                          onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="text-xs text-white/60 block mb-1">Date of Delivery</label>
                        <input
                          type="date"
                          value={form.deliveryDate}
                          onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-white/60 block mb-1">Company / Organization Name *</label>
                        <input
                          value={form.companyName}
                          onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                          placeholder="e.g. Acme Technologies Pvt. Ltd."
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-white/60 block mb-1">Client Contact Person</label>
                        <input
                          value={form.clientName}
                          onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                          placeholder="e.g. Rajesh Sharma"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-white/60 block mb-1">Client Email</label>
                        <input
                          type="email"
                          value={form.clientEmail}
                          onChange={(e) => setForm({ ...form, clientEmail: e.target.value })}
                          placeholder="client@company.com"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-white/60 block mb-1">Client Phone</label>
                        <input
                          value={form.clientPhone}
                          onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
                          placeholder="+91 98765 43210"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-white/60 block mb-1">Project Title *</label>
                      <input
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="e.g. Full-Stack E-Commerce Web & Mobile Application"
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className="text-xs text-white/60 block mb-1">Project Description & Scope Summary</label>
                      <textarea
                        rows={3}
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder="Brief overview of the software/app modules, tech stack, and deliverables..."
                        className={inputCls}
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* 2. Manual Pricing Fields Table */}
                <Card className="border-white/10 bg-white/5 text-white">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-sm font-bold font-display uppercase tracking-wider text-teal-300">
                          Module / Feature Pricing (Manual)
                        </h2>
                        <p className="text-xs text-white/50">
                          Enter each deliverable field with Market Price and Our Price
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAddItem}
                        className="bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 border border-teal-500/30"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" /> Add Field
                      </Button>
                    </div>

                    <div className="space-y-2.5">
                      <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-mono uppercase text-white/50 px-1">
                        <div className="col-span-6">Title of Field / Deliverable</div>
                        <div className="col-span-2 text-right">Market Price</div>
                        <div className="col-span-3 text-right">Our Price</div>
                        <div className="col-span-1"></div>
                      </div>

                      {form.items.map((item, idx) => (
                        <div
                          key={item.id}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-white/10 bg-white/[0.02] p-2.5 sm:p-2"
                        >
                          <div className="sm:col-span-6">
                            <input
                              value={item.title}
                              onChange={(e) => handleUpdateItem(item.id, { title: e.target.value })}
                              placeholder={`Field #${idx + 1} (e.g. Admin Dashboard)`}
                              className={inputCls}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="sm:hidden text-[10px] text-white/50">Market Price</label>
                            <input
                              type="number"
                              min={0}
                              value={item.marketPrice}
                              onChange={(e) =>
                                handleUpdateItem(item.id, { marketPrice: Math.max(0, Number(e.target.value) || 0) })
                              }
                              className={`${inputCls} text-right font-mono`}
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="sm:hidden text-[10px] text-white/50">Our Price</label>
                            <input
                              type="number"
                              min={0}
                              value={item.ourPrice}
                              onChange={(e) =>
                                handleUpdateItem(item.id, { ourPrice: Math.max(0, Number(e.target.value) || 0) })
                              }
                              className={`${inputCls} text-right font-mono border-emerald-500/30`}
                            />
                          </div>
                          <div className="sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              disabled={form.items.length === 1}
                              className="p-1.5 text-white/40 hover:text-red-400 disabled:opacity-25 transition-colors"
                              title="Remove row"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Totals Summary Bar */}
                    <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3.5 grid grid-cols-3 gap-3 text-center">
                      <div>
                        <p className="text-[11px] font-mono text-white/50 uppercase">Market Total</p>
                        <p className="text-sm sm:text-base font-bold font-mono text-white/70 line-through">
                          {formatMoney(totals.marketTotal, form.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-mono text-teal-300 uppercase">Our Total</p>
                        <p className="text-base sm:text-lg font-bold font-mono text-emerald-400">
                          {formatMoney(totals.ourTotal, form.currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-mono text-amber-300 uppercase">Client Saves</p>
                        <p className="text-sm sm:text-base font-bold font-mono text-amber-300">
                          {formatMoney(totals.savings, form.currency)} ({totals.savingsPct}%)
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* 3. Yearly Maintenance */}
                <Card className="border-white/10 bg-white/5 text-white">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold font-display uppercase tracking-wider text-teal-300">
                        Yearly Maintenance Plan
                      </h2>
                      <label className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.maintenance.enabled}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              maintenance: { ...form.maintenance, enabled: e.target.checked },
                            })
                          }
                          className="rounded border-white/20 accent-teal-400"
                        />
                        <span>Include in Quotation</span>
                      </label>
                    </div>

                    {form.maintenance.enabled && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-6">
                            <label className="text-xs text-white/60 block mb-1">Maintenance Title</label>
                            <input
                              value={form.maintenance.title}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  maintenance: { ...form.maintenance, title: e.target.value },
                                })
                              }
                              className={inputCls}
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="text-xs text-white/60 block mb-1">Market Price / Yr</label>
                            <input
                              type="number"
                              min={0}
                              value={form.maintenance.marketPrice}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  maintenance: {
                                    ...form.maintenance,
                                    marketPrice: Math.max(0, Number(e.target.value) || 0),
                                  },
                                })
                              }
                              className={`${inputCls} font-mono text-right`}
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="text-xs text-white/60 block mb-1">Our Price / Yr</label>
                            <input
                              type="number"
                              min={0}
                              value={form.maintenance.ourPrice}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  maintenance: {
                                    ...form.maintenance,
                                    ourPrice: Math.max(0, Number(e.target.value) || 0),
                                  },
                                })
                              }
                              className={`${inputCls} font-mono text-right border-emerald-500/30`}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-xs text-white/60 block mb-1">Maintenance Scope Notes</label>
                          <input
                            value={form.maintenance.notes}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                maintenance: { ...form.maintenance, notes: e.target.value },
                              })
                            }
                            className={inputCls}
                          />
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* 4. Payment Split & Agreement Terms */}
                <Card className="border-white/10 bg-white/5 text-white">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-bold font-display uppercase tracking-wider text-teal-300 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4" /> Agreement & Payment Milestones
                      </h2>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-white/60">Advance %:</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={form.advancePercent}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              advancePercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-16 rounded border border-white/10 bg-white/5 px-2 py-1 text-center font-mono text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-teal-500/20 bg-teal-500/5 p-3">
                        <p className="text-xs text-teal-300 font-mono">
                          Phase 1 ({totals.advancePct}% Before Project Start)
                        </p>
                        <p className="text-lg font-bold font-mono text-white mt-0.5">
                          {formatMoney(totals.advanceAmount, form.currency)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                        <p className="text-xs text-emerald-300 font-mono">
                          Phase 2 ({totals.handoverPct}% Before Final Handover)
                        </p>
                        <p className="text-lg font-bold font-mono text-white mt-0.5">
                          {formatMoney(totals.handoverAmount, form.currency)}
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-white/60 block mb-1">Agreement Terms & Conditions</label>
                      <textarea
                        rows={4}
                        value={form.agreementTerms}
                        onChange={(e) => setForm({ ...form, agreementTerms: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* RIGHT: Printable Client Quotation Preview (always mounted for print) */}
            <div
              className={`quotation-print-wrapper ${
                activeView === "edit"
                  ? "hidden print:block"
                  : activeView === "split"
                    ? "xl:col-span-6"
                    : "max-w-4xl mx-auto w-full"
              }`}
            >
                <div className="quotation-print-area relative overflow-hidden bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200">
                  {/* Top Brand Accent Bar */}
                  <div className="h-2 w-full bg-gradient-to-r from-slate-900 via-teal-600 to-cyan-500" />

                  {/* Centered Logo Watermark */}
                  <div className="quotation-watermark pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0">
                    <img
                      src="/hackmatesroundlogo.png"
                      alt=""
                      aria-hidden="true"
                      className="w-80 h-80 object-contain opacity-[0.055]"
                    />
                  </div>

                  {/* Corner Website, Instagram & WhatsApp Strip */}
                  <div className="relative z-10 px-6 sm:px-8 pt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 border-b border-slate-100 pb-2.5">
                    <span>UDYAM-MH-26-1146095 • Maharashtra, India</span>
                    <div className="flex flex-wrap items-center gap-3 text-slate-700 font-semibold">
                      <span>hackmates.tech</span>
                      <span className="text-slate-300">•</span>
                      <span className="inline-flex items-center gap-1 text-pink-700">
                        <InstagramLogo className="w-3.5 h-3.5" />
                        <span>@hackmates.tech</span>
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <WhatsAppLogo className="w-3.5 h-3.5" />
                        <span>+91 72498 30281</span>
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 p-6 sm:p-8 pt-5 space-y-6">
                    {/* Letterhead */}
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
                      <div className="flex items-center gap-3.5">
                        <img
                          src="/hackmatesroundlogo.png"
                          alt="HackMates"
                          className="w-14 h-14 rounded-full border-2 border-teal-600/30 shadow-sm object-cover"
                        />
                        <div>
                          <h2 className="text-2xl font-bold font-display tracking-tight text-slate-900">
                            HackMates
                          </h2>
                          <p className="text-xs font-medium text-slate-600">
                            Software, Web & Mobile App Engineering Collective
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-600">
                            <span>official@hackmates.tech</span>
                            <span>•</span>
                            <span>https://hackmates.tech</span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 text-pink-700">
                              <InstagramLogo className="w-3 h-3" />
                              <span>@hackmates.tech</span>
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <WhatsAppLogo className="w-3 h-3" />
                              <span>+91 72498 30281</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="inline-block px-3 py-1 rounded-md bg-slate-900 text-white font-mono text-xs font-bold uppercase tracking-wider">
                          Official Quotation
                        </span>
                        <p className="font-mono text-xs font-bold text-slate-900 mt-2">
                          ID: {form.quotationId || "HM-QT-DRAFT"}
                        </p>
                        <p className="text-xs text-slate-600">Issue Date: {form.issueDate}</p>
                        {form.validUntil && (
                          <p className="text-xs text-slate-600">Valid Until: {form.validUntil}</p>
                        )}
                      </div>
                    </div>

                  {/* Client & Project Overview */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-1">
                        Prepared For
                      </p>
                      <p className="font-bold text-base text-slate-900">
                        {form.companyName || "Client Company Name"}
                      </p>
                      {form.clientName && <p className="text-xs text-slate-700">Attn: {form.clientName}</p>}
                      {(form.clientEmail || form.clientPhone) && (
                        <p className="text-xs text-slate-600 mt-0.5">
                          {[form.clientEmail, form.clientPhone].filter(Boolean).join(" • ")}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-1">
                        Project Category
                      </p>
                      <p className="font-semibold text-sm text-teal-700">{form.projectType}</p>
                      <p className="font-bold text-sm text-slate-900 mt-1">
                        {form.title || "Project Title"}
                      </p>
                    </div>
                  </div>

                  {form.description && (
                    <div>
                      <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-1.5">
                        Project Scope & Overview
                      </h3>
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {form.description}
                      </p>
                    </div>
                  )}

                  {/* Pricing Comparison Table */}
                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">
                      Development Cost Breakdown
                    </h3>
                    <div className="overflow-hidden rounded-xl border border-slate-200">
                      <table className="w-full text-sm border-collapse">
                        <thead>
                          <tr className="bg-slate-900 text-white text-left">
                            <th className="py-2.5 px-3 font-mono text-xs uppercase">#</th>
                            <th className="py-2.5 px-3 font-mono text-xs uppercase">Deliverable / Module</th>
                            <th className="py-2.5 px-3 font-mono text-xs uppercase text-right">Market Price</th>
                            <th className="py-2.5 px-3 font-mono text-xs uppercase text-right">Our Price</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {form.items.map((item, idx) => (
                            <tr key={item.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-3 font-mono text-xs text-slate-500">{idx + 1}</td>
                              <td className="py-2.5 px-3 font-medium text-slate-900">
                                {item.title || "Untitled Module"}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-slate-500 line-through">
                                {formatMoney(item.marketPrice, form.currency)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                                {formatMoney(item.ourPrice, form.currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold">
                            <td colSpan={2} className="py-3 px-3 text-slate-900">
                              Total Development Cost
                              {totals.savings > 0 && (
                                <span className="ml-2 inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-xs font-mono">
                                  You Save {formatMoney(totals.savings, form.currency)} ({totals.savingsPct}%)
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-slate-500 line-through">
                              {formatMoney(totals.marketTotal, form.currency)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-base text-teal-700">
                              {formatMoney(totals.ourTotal, form.currency)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* Yearly Maintenance Table (Starts on Page 2 when printing) */}
                  {form.maintenance.enabled && (
                    <div className="print-page-break print-avoid-break">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">
                        Annual Maintenance & Support (Yearly)
                      </h3>
                      <div className="overflow-hidden rounded-xl border border-slate-200">
                        <table className="w-full text-sm border-collapse">
                          <thead>
                            <tr className="bg-slate-800 text-white text-left">
                              <th className="py-2.5 px-3 font-mono text-xs uppercase">Maintenance Plan</th>
                              <th className="py-2.5 px-3 font-mono text-xs uppercase text-right">
                                Market Price / Year
                              </th>
                              <th className="py-2.5 px-3 font-mono text-xs uppercase text-right">
                                Our Price / Year
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="bg-white">
                              <td className="py-3 px-3">
                                <p className="font-semibold text-slate-900">{form.maintenance.title}</p>
                                {form.maintenance.notes && (
                                  <p className="text-xs text-slate-600 mt-0.5">{form.maintenance.notes}</p>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-slate-500 line-through align-top">
                                {formatMoney(totals.maintMarket, form.currency)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-teal-700 align-top">
                                {formatMoney(totals.maintOur, form.currency)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Project Timeline: Date of Start & Date of Delivery (Page 2) */}
                  <div className={`${!form.maintenance.enabled ? "print-page-break" : ""} print-avoid-break`}>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">
                      Project Delivery Timeline
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-mono uppercase text-slate-500">Project Kickoff</p>
                          <p className="text-sm font-semibold text-slate-900">Date of Start</p>
                        </div>
                        <p className="text-sm font-bold font-mono text-teal-700">
                          {form.startDate || "TBD"}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-mono uppercase text-slate-500">Final Handover</p>
                          <p className="text-sm font-semibold text-slate-900">Date of Delivery</p>
                        </div>
                        <p className="text-sm font-bold font-mono text-teal-700">
                          {form.deliveryDate || "TBD"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Payment Agreement Schedule */}
                  <div className="print-avoid-break">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 mb-2">
                      Payment Agreement Schedule
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-mono uppercase text-slate-500">
                            1st Installment ({totals.advancePct}%)
                          </p>
                          <p className="text-sm font-semibold text-slate-900">Before Project Start</p>
                        </div>
                        <p className="text-base font-bold font-mono text-slate-900">
                          {formatMoney(totals.advanceAmount, form.currency)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-mono uppercase text-slate-500">
                            2nd Installment ({totals.handoverPct}%)
                          </p>
                          <p className="text-sm font-semibold text-slate-900">Before Final Handover</p>
                        </div>
                        <p className="text-base font-bold font-mono text-slate-900">
                          {formatMoney(totals.handoverAmount, form.currency)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Agreement Terms */}
                  {form.agreementTerms && (
                    <div className="print-avoid-break rounded-xl border border-slate-200 p-4 bg-slate-50/70">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-slate-600 mb-1.5 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" /> Terms & Agreement
                      </h3>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {form.agreementTerms}
                      </p>
                    </div>
                  )}

                    {/* Signature & Official Stamp Footer */}
                    <div className="print-avoid-break pt-6 border-t border-slate-200 flex flex-wrap items-end justify-between gap-6 text-xs text-slate-600">
                      <div>
                        <FounderSignatureSvg />
                        <p className="font-bold text-slate-900 text-sm">Pavan Mali</p>
                        <p className="font-semibold text-teal-800">Founder of HackMates</p>
                        <p className="font-mono text-[11px] text-slate-600 mt-0.5">Date: {form.issueDate}</p>
                        <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                          official@hackmates.tech • +91 72498 30281
                        </p>
                      </div>

                      <div className="flex items-center justify-center">
                        <HackMatesStampSvg date={form.issueDate} />
                      </div>

                      <div className="text-right">
                        <div className="w-44 border-b border-slate-400 mb-1.5 h-10 ml-auto"></div>
                        <p className="font-semibold text-slate-900">Client Acceptance Signature</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Date: ____ / ____ / ________</p>
                      </div>
                    </div>

                    {/* Bottom Corner Footer Strip */}
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                      <span>Generated by HackMates Official Quotation System</span>
                      <div className="flex flex-wrap items-center gap-2.5 text-slate-600 font-semibold">
                        <span>hackmates.tech</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-pink-700">
                          <InstagramLogo className="w-3 h-3" />
                          <span>@hackmates.tech</span>
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <WhatsAppLogo className="w-3 h-3" />
                          <span>+91 72498 30281</span>
                        </span>
                        <span>•</span>
                        <span>official@hackmates.tech</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminQuotations;
