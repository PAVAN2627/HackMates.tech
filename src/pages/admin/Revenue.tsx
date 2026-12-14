import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  TrendingUp,
  Search,
  Calendar,
  Filter,
  Globe,
  GraduationCap,
  Hotel,
  Coffee,
  IndianRupee,
  Wrench,
  Plus,
  Trash2,
  Loader2,
  BarChart3,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { collection, deleteDoc, doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { usePlatform } from "@/context/PlatformContext";
import DashboardSidebar from "@/components/DashboardSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { RevenueCategory } from "./Quotations";

interface RevenueRecord {
  id: string;
  quotationId?: string;
  revenueCategory?: RevenueCategory;
  revenueTitle?: string;
  batchName?: string;
  internshipAmount?: number;
  billingSoftwareCost?: number;
  websiteCost?: number;
  revenueAmount?: number;
  maintenanceRevenue?: number;
  issueDate?: string;
  title?: string;
  companyName?: string;
  currency?: "INR" | "USD";
  items?: { marketPrice?: number; ourPrice?: number }[];
  maintenance?: { enabled?: boolean; ourPrice?: number };
}

const CATEGORIES: RevenueCategory[] = [
  "Websites",
  "Internship",
  "Hotel Billing Software",
  "Cafe Billing Software",
  "Hotel Billing Software + Website",
  "Cafe Billing Software + Website",
];

const CATEGORY_META: Record<
  RevenueCategory,
  { icon: typeof Globe; color: string; badgeClass: string; barColor: string }
> = {
  Websites: {
    icon: Globe,
    color: "text-teal-400",
    badgeClass: "bg-teal-500/15 text-teal-300 border-teal-500/30",
    barColor: "#2dd4bf",
  },
  Internship: {
    icon: GraduationCap,
    color: "text-violet-400",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    barColor: "#a78bfa",
  },
  "Hotel Billing Software": {
    icon: Hotel,
    color: "text-amber-400",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    barColor: "#fbbf24",
  },
  "Cafe Billing Software": {
    icon: Coffee,
    color: "text-cyan-400",
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    barColor: "#22d3ee",
  },
  "Hotel Billing Software + Website": {
    icon: Hotel,
    color: "text-emerald-400",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    barColor: "#10b981",
  },
  "Cafe Billing Software + Website": {
    icon: Coffee,
    color: "text-indigo-400",
    badgeClass: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    barColor: "#818cf8",
  },
};

const MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

function getRecordBaseRevenue(r: RevenueRecord): number {
  if (typeof r.revenueAmount === "number") return r.revenueAmount;
  if (r.revenueCategory === "Internship") return Number(r.internshipAmount) || 0;
  return (r.items || []).reduce((sum, it) => sum + (Number(it.ourPrice) || 0), 0);
}

function getRecordMaintRevenue(r: RevenueRecord): number {
  if (typeof r.maintenanceRevenue === "number") return r.maintenanceRevenue;
  if (r.revenueCategory === "Internship") return 0;
  return r.maintenance?.enabled ? Number(r.maintenance.ourPrice) || 0 : 0;
}

function formatINR(amount: number) {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

const AdminRevenue = () => {
  const navigate = useNavigate();
  const { loading, sessionUser, logout } = usePlatform();
  const [records, setRecords] = useState<RevenueRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<"All" | RevenueCategory>("All");
  const [yearFilter, setYearFilter] = useState<string>("All");
  const [monthFilter, setMonthFilter] = useState<string>("All");
  const [includeMaintenance, setIncludeMaintenance] = useState<boolean>(false);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionUser) return;
    const unsub = onSnapshot(collection(db, "quotations"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as RevenueRecord));
      setRecords(list.sort((a, b) => (b.issueDate || "").localeCompare(a.issueDate || "")));
    });
    return () => unsub();
  }, [sessionUser]);

  const availableYears = useMemo(() => {
    const years = new Set<string>([String(new Date().getFullYear())]);
    records.forEach((r) => {
      const y = (r.issueDate || "").slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      const cat = r.revenueCategory || "Websites";
      if (categoryFilter !== "All" && cat !== categoryFilter) return false;
      const rYear = (r.issueDate || "").slice(0, 4);
      const rMonth = (r.issueDate || "").slice(5, 7);
      if (yearFilter !== "All" && rYear !== yearFilter) return false;
      if (monthFilter !== "All" && rMonth !== monthFilter) return false;
      if (!q) return true;
      return (
        (r.quotationId || "").toLowerCase().includes(q) ||
        (r.title || "").toLowerCase().includes(q) ||
        (r.revenueTitle || "").toLowerCase().includes(q) ||
        (r.companyName || "").toLowerCase().includes(q) ||
        (r.batchName || "").toLowerCase().includes(q)
      );
    });
  }, [records, categoryFilter, yearFilter, monthFilter, search]);

  const stats = useMemo(() => {
    const overallBase = records.reduce((s, r) => s + getRecordBaseRevenue(r), 0);
    const overallMaint = records.reduce((s, r) => s + getRecordMaintRevenue(r), 0);

    const filteredBase = filteredRecords.reduce((s, r) => s + getRecordBaseRevenue(r), 0);
    const filteredMaint = filteredRecords.reduce((s, r) => s + getRecordMaintRevenue(r), 0);

    const activeYear = yearFilter === "All" ? String(new Date().getFullYear()) : yearFilter;
    const yearlyRecords = records.filter((r) => (r.issueDate || "").startsWith(activeYear));
    const yearlyBase = yearlyRecords.reduce((s, r) => s + getRecordBaseRevenue(r), 0);
    const yearlyMaint = yearlyRecords.reduce((s, r) => s + getRecordMaintRevenue(r), 0);

    const byCategory = CATEGORIES.map((cat) => {
      const catRows = filteredRecords.filter((r) => (r.revenueCategory || "Websites") === cat);
      const base = catRows.reduce((s, r) => s + getRecordBaseRevenue(r), 0);
      const maint = catRows.reduce((s, r) => s + getRecordMaintRevenue(r), 0);
      return {
        category: cat,
        count: catRows.length,
        base,
        maint,
        total: includeMaintenance ? base + maint : base,
      };
    });

    const monthlyTrend = MONTHS.map((m) => {
      const mRows = records.filter((r) => {
        const y = (r.issueDate || "").slice(0, 4);
        const mo = (r.issueDate || "").slice(5, 7);
        const matchCat = categoryFilter === "All" || (r.revenueCategory || "Websites") === categoryFilter;
        return y === activeYear && mo === m.value && matchCat;
      });
      const base = mRows.reduce((s, r) => s + getRecordBaseRevenue(r), 0);
      const maint = mRows.reduce((s, r) => s + getRecordMaintRevenue(r), 0);
      return {
        month: m.label.slice(0, 3),
        revenue: includeMaintenance ? base + maint : base,
      };
    });

    return {
      overallTotal: includeMaintenance ? overallBase + overallMaint : overallBase,
      overallMaint,
      filteredTotal: includeMaintenance ? filteredBase + filteredMaint : filteredBase,
      filteredMaint,
      yearlyTotal: includeMaintenance ? yearlyBase + yearlyMaint : yearlyBase,
      activeYear,
      byCategory,
      monthlyTrend,
    };
  }, [records, filteredRecords, yearFilter, categoryFilter, includeMaintenance]);

  if (!loading && !sessionUser) return <Navigate to="/login" replace />;
  if (!loading && sessionUser?.role !== "Admin") return <Navigate to="/login" replace />;
  if (!sessionUser) return null;

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, "quotations", id));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background relative overflow-x-hidden flex">
      <div className="shrink-0">
        <DashboardSidebar
          role="Admin"
          userName={sessionUser.name}
          onLogout={logout}
          activeSection="revenue"
          onSectionChange={() => {}}
        />
      </div>

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Header */}
        <header className="border-b border-white/10 bg-slate-950/70 backdrop-blur-xl sticky top-0 z-20">
          <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 pl-12 lg:pl-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold font-display text-white">Revenue Analytics</h1>
                <p className="text-xs text-white/50">
                  Track overall & yearly revenue across Websites, Internship, Hotel & Cafe Billing Software
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={() => navigate("/admin/quotations")}
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <Plus className="w-4 h-4 mr-1" /> Add Quotation / Batch Revenue
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-6">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card className="border-emerald-500/25 bg-emerald-500/[0.06] text-white">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono uppercase text-emerald-300">Overall Revenue</span>
                  <IndianRupee className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-2xl font-bold font-mono text-white">{formatINR(stats.overallTotal)}</p>
                <p className="text-xs text-white/50 mt-1">All-time across {records.length} entries</p>
              </CardContent>
            </Card>

            <Card className="border-teal-500/25 bg-teal-500/[0.06] text-white">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono uppercase text-teal-300">
                    Yearly ({stats.activeYear})
                  </span>
                  <Calendar className="w-4 h-4 text-teal-400" />
                </div>
                <p className="text-2xl font-bold font-mono text-white">{formatINR(stats.yearlyTotal)}</p>
                <p className="text-xs text-white/50 mt-1">Total for {stats.activeYear}</p>
              </CardContent>
            </Card>

            <Card className="border-cyan-500/25 bg-cyan-500/[0.06] text-white">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono uppercase text-cyan-300">Filtered Revenue</span>
                  <Filter className="w-4 h-4 text-cyan-400" />
                </div>
                <p className="text-2xl font-bold font-mono text-white">{formatINR(stats.filteredTotal)}</p>
                <p className="text-xs text-white/50 mt-1">
                  {filteredRecords.length} matching {categoryFilter === "All" ? "all categories" : categoryFilter}
                </p>
              </CardContent>
            </Card>

            <Card className="border-amber-500/25 bg-amber-500/[0.06] text-white">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono uppercase text-amber-300">Yearly Maintenance</span>
                  <Wrench className="w-4 h-4 text-amber-400" />
                </div>
                <p className="text-2xl font-bold font-mono text-white">{formatINR(stats.filteredMaint)}</p>
                <p className="text-xs text-white/50 mt-1">Annual support / AMC value</p>
              </CardContent>
            </Card>
          </div>

          {/* Filter Bar */}
          <Card className="border-white/10 bg-white/5 text-white">
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("All")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    categoryFilter === "All"
                      ? "bg-teal-500/20 border-teal-400/50 text-teal-200"
                      : "bg-white/5 border-white/10 text-white/70 hover:text-white"
                  }`}
                >
                  All Categories
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      categoryFilter === cat
                        ? "bg-teal-500/20 border-teal-400/50 text-teal-200"
                        : "bg-white/5 border-white/10 text-white/70 hover:text-white"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                >
                  <option value="All">All Years (Overall)</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      Year: {y}
                    </option>
                  ))}
                </select>

                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                >
                  <option value="All">All Months</option>
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>

                <label className="flex items-center gap-1.5 text-xs text-white/80 cursor-pointer px-2">
                  <input
                    type="checkbox"
                    checked={includeMaintenance}
                    onChange={(e) => setIncludeMaintenance(e.target.checked)}
                    className="accent-teal-400"
                  />
                  <span>Include Maintenance</span>
                </label>

                <div className="relative w-48 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, batch, client..."
                    className="w-full rounded-lg border border-white/10 bg-white/5 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-teal-400/50"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 6 Category Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {stats.byCategory.map((item) => {
              const meta = CATEGORY_META[item.category];
              const Icon = meta.icon;
              return (
                <motion.div
                  key={item.category}
                  whileHover={{ y: -2 }}
                  onClick={() =>
                    setCategoryFilter(categoryFilter === item.category ? "All" : item.category)
                  }
                  className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                    categoryFilter === item.category
                      ? "border-teal-400/60 bg-teal-500/10"
                      : "border-white/10 bg-white/5 hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${meta.color}`} />
                      <span className="text-xs font-semibold text-white">{item.category}</span>
                    </div>
                    <Badge variant="outline" className="text-[10px] border-white/15 text-white/70">
                      {item.count}
                    </Badge>
                  </div>
                  <p className="text-xl font-bold font-mono text-white">{formatINR(item.total)}</p>
                  {item.maint > 0 && (
                    <p className="text-[11px] font-mono text-white/50 mt-1">
                      + {formatINR(item.maint)}/yr AMC
                    </p>
                  )}
                </motion.div>
              );
            })}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-white/10 bg-white/5 text-white">
              <CardContent className="p-5">
                <h3 className="text-sm font-bold font-display mb-4 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-teal-400" /> Revenue by Category
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.byCategory} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "rgba(255,255,255,0.15)",
                          color: "#fff",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number) => [formatINR(value), "Revenue"]}
                      />
                      <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                        {stats.byCategory.map((entry) => (
                          <Cell key={entry.category} fill={CATEGORY_META[entry.category].barColor} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="border-white/10 bg-white/5 text-white">
              <CardContent className="p-5">
                <h3 className="text-sm font-bold font-display mb-4 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" /> Monthly Revenue ({stats.activeYear})
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.monthlyTrend} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "rgba(255,255,255,0.15)",
                          color: "#fff",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number) => [formatINR(value), "Revenue"]}
                      />
                      <Bar dataKey="revenue" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Revenue Ledger Table */}
          <Card className="border-white/10 bg-white/5 text-white">
            <CardContent className="p-5">
              <h3 className="text-sm font-bold font-display mb-4">
                Revenue Records ({filteredRecords.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-left text-xs font-mono uppercase text-white/50">
                      <th className="py-2.5 pr-3">Date</th>
                      <th className="py-2.5 pr-3">Category</th>
                      <th className="py-2.5 pr-3">Title / Batch / Client</th>
                      <th className="py-2.5 pr-3 text-right">Amount</th>
                      <th className="py-2.5 pr-3 text-right">Yearly AMC</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredRecords.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-white/45">
                          No revenue entries match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      filteredRecords.map((r) => {
                        const cat = r.revenueCategory || "Websites";
                        const meta = CATEGORY_META[cat];
                        const base = getRecordBaseRevenue(r);
                        const maint = getRecordMaintRevenue(r);
                        const displayTitle =
                          cat === "Internship"
                            ? `Batch: ${r.batchName || "N/A"}`
                            : cat === "Websites" && r.revenueTitle
                              ? `${r.revenueTitle} (${r.companyName || r.title || ""})`
                              : `${r.title || "Untitled"} — ${r.companyName || ""}`;

                        return (
                          <tr key={r.id} className="hover:bg-white/[0.03]">
                            <td className="py-3 pr-3 font-mono text-xs text-white/70 whitespace-nowrap">
                              {r.issueDate || "—"}
                            </td>
                            <td className="py-3 pr-3 whitespace-nowrap">
                              <Badge variant="outline" className={`text-[11px] ${meta.badgeClass}`}>
                                {cat}
                              </Badge>
                            </td>
                            <td className="py-3 pr-3">
                              <p className="text-xs font-semibold text-white">{displayTitle}</p>
                              {(cat === "Hotel Billing Software + Website" ||
                                cat === "Cafe Billing Software + Website") &&
                                (typeof r.billingSoftwareCost === "number" || typeof r.websiteCost === "number") && (
                                  <p className="text-[11px] font-mono text-emerald-300/80">
                                    {cat === "Hotel Billing Software + Website"
                                      ? "Hotel Billing"
                                      : "Cafe Billing"}
                                    : {formatINR(Number(r.billingSoftwareCost) || 0)} • Website:{" "}
                                    {formatINR(Number(r.websiteCost) || 0)}
                                  </p>
                                )}
                              {r.quotationId && cat !== "Internship" && (
                                <p className="text-[11px] font-mono text-white/45">{r.quotationId}</p>
                              )}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono font-semibold text-emerald-400 whitespace-nowrap">
                              {formatINR(base)}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono text-xs text-amber-300 whitespace-nowrap">
                              {maint > 0 ? `${formatINR(maint)}/yr` : "—"}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDelete(r.id)}
                                disabled={deletingId === r.id}
                                className="p-1.5 text-white/40 hover:text-red-400 transition-colors"
                                title="Delete record"
                              >
                                {deletingId === r.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
};

export default AdminRevenue;
