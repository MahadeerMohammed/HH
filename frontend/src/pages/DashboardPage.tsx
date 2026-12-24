import { IonButton, IonSpinner } from "@ionic/react";
import { useEffect, useMemo, useState } from "react";
import { SectionCard } from "../components/SectionCard";
import { WorkspacePage } from "../components/WorkspacePage";
import { AppSelect } from "../components/AppSelect";
import { useAuth } from "../contexts/AuthContext";
import { formatCurrency, formatDate, formatPercent } from "../lib/formatters";
import type { ExpenseCategory, ExpenseEntry, RevenueEntry, Room } from "../types";

type PeriodUnit = "day" | "week" | "month" | "year" | "all";
type TabFilter = { unit: PeriodUnit; year: number; selectedPeriods: string[]; selectedRooms: string[]; airFilter: string; categoryFilter: string[] };
type DashboardData = { rooms: Room[]; revenue: RevenueEntry[]; expenses: ExpenseEntry[] };
const categoryNames: Record<ExpenseCategory, string> = {
  HOUSEKEEPING: "Housekeeping", MAINTENANCE: "Maintenance", UTILITIES: "Utilities", PAYROLL: "Payroll",
  SOFTWARE: "Software", MARKETING: "Marketing", TAX: "Tax", OTHER: "Other"
};
const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const periodsFor = (unit: PeriodUnit, year: number) => {
  if (unit === "all") return [{ key: "all", label: "All", from: "0000-01-01", to: "9999-12-31" }];
  if (unit === "year") return Array.from({ length: 8 }, (_, i) => { const y = year - i; return { key: String(y), label: String(y), from: `${y}-01-01`, to: `${y}-12-31` }; });
  if (unit === "month") {
    const currentYear = new Date().getFullYear();
    const latestMonth = year === currentYear ? new Date().getMonth() : 11;
    return Array.from({ length: 24 }, (_, i) => { const d = new Date(year, latestMonth - i, 1); const y = d.getFullYear(); const m = d.getMonth(); return { key: `${y}-${String(m + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }), from: iso(d), to: iso(new Date(y, m + 1, 0)) }; });
  }
  if (unit === "week") return Array.from({ length: 26 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - d.getDay() - i * 7); const start = new Date(d); start.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const end = new Date(start); end.setDate(start.getDate() + 6); return { key: iso(start), label: `Week ${iso(start)} – ${iso(end)}`, from: iso(start), to: iso(end) }; });
  return Array.from({ length: 31 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); const key = iso(d); return { key, label: d.toLocaleDateString("en-IN", { dateStyle: "medium" }), from: key, to: key }; });
};

interface MultiChoiceProps {
  label: string;
  options: Array<{ value: string; label: string }>;
  selected: string[];
  onChange: (values: string[]) => void;
}

const MultiChoice = ({ label, options, selected, onChange }: MultiChoiceProps) => (
  <details className="dashboard-multi-choice">
    <summary><span>{label}</span><small>{selected.length ? `${selected.length} selected` : "All"}</small></summary>
    <div className="dashboard-multi-choice__menu">
      {options.map((option) => <label key={option.value}><input type="checkbox" checked={selected.includes(option.value)} onChange={() => onChange(selected.includes(option.value) ? selected.filter((value) => value !== option.value) : [...selected, option.value])} /><span>{option.label}</span></label>)}
      {!options.length ? <small>No options available</small> : null}
    </div>
  </details>
);

export const DashboardPage = () => {
  const { apiRequest } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [section, setSection] = useState<"revenue" | "expenses">("revenue");
  const [tablePages, setTablePages] = useState({ revenue: 0, expenses: 0 });
  const tablePageSize = 30;
  const [showFilters, setShowFilters] = useState(false);
  const [tabFilters, setTabFilters] = useState<Record<"revenue" | "expenses", TabFilter>>(() => {
    const initial = { unit: "month" as PeriodUnit, year: new Date().getFullYear(), selectedPeriods: [], selectedRooms: [], airFilter: "all", categoryFilter: [] };
    return { revenue: { ...initial }, expenses: { ...initial } };
  });
  const filters = tabFilters[section];
  const updateFilter = <K extends keyof TabFilter>(key: K, value: TabFilter[K]) => {
    setTabFilters((current) => ({ ...current, [section]: { ...current[section], [key]: value } }));
    setTablePages((current) => ({ ...current, [section]: 0 }));
  };
  const clearFilters = () => {
    setTabFilters((current) => ({
      ...current,
      [section]: { unit: "month", year: new Date().getFullYear(), selectedPeriods: [], selectedRooms: [], airFilter: "all", categoryFilter: [] }
    }));
    setTablePages((current) => ({ ...current, [section]: 0 }));
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([apiRequest<Room[]>("/api/v1/rooms"), apiRequest<RevenueEntry[]>("/api/v1/revenue"), apiRequest<ExpenseEntry[]>("/api/v1/expenses")])
      .then(([rooms, revenue, expenses]) => { if (!cancelled) setData({ rooms, revenue, expenses }); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Unable to load dashboard."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [apiRequest]);

  const periods = useMemo(() => periodsFor(filters.unit, filters.year), [filters.unit, filters.year]);
  useEffect(() => {
    const valid = filters.selectedPeriods.filter((key) => periods.some((period) => period.key === key));
    if (valid.length !== filters.selectedPeriods.length || !valid.length) updateFilter("selectedPeriods", valid.length ? valid : [periods[0]?.key].filter(Boolean));
  }, [section, periods]);
  const ranges = periods.filter((period) => filters.selectedPeriods.includes(period.key));
  const inRange = (date: string) => ranges.some((range) => date >= range.from && date <= range.to);
  const roomIds = new Set(filters.selectedRooms);
  const visibleRooms = (data?.rooms ?? []).filter((room) => (!roomIds.size || roomIds.has(room.id)) && (filters.airFilter === "all" || room.airConditioned === (filters.airFilter === "ac")));
  const visibleRoomIds = new Set(visibleRooms.map((room) => room.id));
  const revenue = (data?.revenue ?? []).filter((entry) => inRange(entry.checkInDate) && visibleRoomIds.has(entry.roomId));
  const expenses = (data?.expenses ?? []).filter((entry) => inRange(entry.expenseDate) && (!entry.roomId || visibleRoomIds.has(entry.roomId)) && (!filters.categoryFilter.length || filters.categoryFilter.includes(entry.category)));
  const currentRows = section === "revenue" ? revenue : expenses;
  const totalPages = Math.ceil(currentRows.length / tablePageSize);
  const currentPage = Math.min(tablePages[section], Math.max(totalPages - 1, 0));
  const pageRows = currentRows.slice(currentPage * tablePageSize, (currentPage + 1) * tablePageSize);
  const changeTablePage = (page: number) => setTablePages((current) => ({ ...current, [section]: page }));
  const gross = revenue.reduce((sum, entry) => sum + entry.grossRevenue, 0);
  const expenseTotal = expenses.reduce((sum, entry) => sum + entry.amount, 0);
  const occupiedAll = (data?.rooms ?? []).filter((room) => room.status === "OCCUPIED");
  const availableAll = (data?.rooms ?? []).filter((room) => room.status === "AVAILABLE");

  if (loading) return <WorkspacePage title="Dashboard"><div className="centered-state centered-state--panel"><IonSpinner /><p>Loading dashboard…</p></div></WorkspacePage>;
  return <WorkspacePage title="Dashboard" className="dashboard-page" description="Room occupancy, revenue, and expenses in one place." notices={error ? <div className="alert alert--danger">{error}</div> : null}>
    <div className="dashboard-tab-content" role="tabpanel">
      <div className="dashboard-filter-toolbar">
        <strong>{section === "revenue" ? "Revenue filters" : "Expense filters"}</strong>
        <div><button type="button" onClick={() => setShowFilters((shown) => !shown)}>{showFilters ? "Hide filters" : "Show filters"}</button><button type="button" onClick={clearFilters}>Clear filters</button></div>
      </div>
      {showFilters ? <div className="dashboard-controls">
        <label className="field"><span>Period</span><AppSelect value={filters.unit} onValueChange={(value) => updateFilter("unit", value as PeriodUnit)} options={[{ value: "day", label: "Daily" }, { value: "week", label: "Weekly" }, { value: "month", label: "Monthly" }, { value: "year", label: "Yearly" }, { value: "all", label: "All" }]} ariaLabel="Select period" /></label>
        {filters.unit !== "all" ? <>
          <label className="field"><span>Year</span><AppSelect value={String(filters.year)} onValueChange={(value) => updateFilter("year", Number(value))} options={Array.from({ length: 8 }, (_, i) => new Date().getFullYear() - i).map((year) => ({ value: String(year), label: String(year) }))} ariaLabel="Select year" /></label>
          <MultiChoice label={`${filters.unit[0].toUpperCase()}${filters.unit.slice(1)}s`} options={periods.map((period) => ({ value: period.key, label: period.label }))} selected={filters.selectedPeriods} onChange={(values) => updateFilter("selectedPeriods", values)} />
        </> : null}
        <label className="field"><span>Room type</span><AppSelect value={filters.airFilter} onValueChange={(value) => updateFilter("airFilter", value)} options={[{ value: "all", label: "AC and Non-AC" }, { value: "ac", label: "AC only" }, { value: "non-ac", label: "Non-AC only" }]} ariaLabel="Select room type" /></label>
        <MultiChoice label="Rooms" options={(data?.rooms ?? []).map((room) => ({ value: room.id, label: `Room ${room.roomNumber} · ${room.airConditioned ? "AC" : "Non-AC"}` }))} selected={filters.selectedRooms} onChange={(values) => updateFilter("selectedRooms", values)} />
        {section === "expenses" ? <MultiChoice label="Categories" options={Object.entries(categoryNames).map(([value, label]) => ({ value, label }))} selected={filters.categoryFilter} onChange={(values) => updateFilter("categoryFilter", values)} /> : null}
      </div> : null}
      <nav className="dashboard-tabs" role="tablist" aria-label="Financial dashboard sections">
        {(["revenue", "expenses"] as const).map((tab) => <button key={tab} role="tab" aria-selected={section === tab} className={section === tab ? "is-active" : ""} onClick={() => setSection(tab)}>{tab === "revenue" ? "Revenue" : "Expenses"}</button>)}
      </nav>
      <div className="dashboard-tab-total"><span>{section === "revenue" ? "Total revenue" : "Total expenses"}</span><strong>{formatCurrency(section === "revenue" ? gross : expenseTotal)}</strong><small>{section === "revenue" ? revenue.length : expenses.length} records · {ranges.map((r) => r.label).join(", ") || "Choose periods"}</small></div>
    <SectionCard title={section === "revenue" ? "Revenue details" : "Expense details"} subtitle={`${ranges.map((r) => r.label).join(", ") || "Choose one or more periods"} · ${visibleRooms.length} rooms in filter`}>
      {section === "revenue" ? <div className="table-shell"><table><thead><tr><th>Date</th><th>Guest</th><th>Room</th><th>Stay</th><th>Revenue</th></tr></thead><tbody>{(pageRows as RevenueEntry[]).map((entry) => <tr key={entry.id}><td data-label="Date">{formatDate(entry.checkInDate)}</td><td data-label="Guest">{entry.guestName}</td><td data-label="Room">{entry.roomNumber}</td><td data-label="Stay">{entry.rentDays} days</td><td data-label="Revenue" className="dashboard-amount-cell">{formatCurrency(entry.grossRevenue)}</td></tr>)}</tbody></table>{revenue.length === 0 ? <p className="dashboard-empty-state">No revenue records match these filters.</p> : null}</div> : <div className="table-shell"><table><thead><tr><th>Date</th><th>Category</th><th>Vendor</th><th>Room</th><th>Amount</th></tr></thead><tbody>{(pageRows as ExpenseEntry[]).map((entry) => <tr key={entry.id}><td data-label="Date">{formatDate(entry.expenseDate)}</td><td data-label="Category">{categoryNames[entry.category]}</td><td data-label="Vendor">{entry.vendorName}</td><td data-label="Room">{entry.roomNumber ? `Room ${entry.roomNumber}` : "Property"}</td><td data-label="Amount" className="dashboard-amount-cell">{formatCurrency(entry.amount)}</td></tr>)}</tbody></table>{expenses.length === 0 ? <p className="dashboard-empty-state">No expense records match these filters.</p> : null}</div>}
      <footer className="finance-list-pagination">
        <IonButton fill="outline" color="dark" onClick={() => changeTablePage(currentPage - 1)} disabled={currentPage === 0}>
          Prev
        </IonButton>
        <span>Page {totalPages === 0 ? 0 : currentPage + 1} of {totalPages} | {currentRows.length} records</span>
        <IonButton fill="outline" color="dark" onClick={() => changeTablePage(currentPage + 1)} disabled={totalPages === 0 || currentPage >= totalPages - 1}>
          Next
        </IonButton>
      </footer>
      <div className="dashboard-detail-actions"><IonButton fill="clear" routerLink={section === "revenue" ? "/revenue" : "/expenses"}>Open {section} page</IonButton></div>
    </SectionCard>
    </div>
    <details className="dashboard-occupancy">
      <summary>Room occupancy · {occupiedAll.length} occupied of {data?.rooms.length ?? 0} rooms ({formatPercent(data?.rooms.length ? occupiedAll.length * 100 / data.rooms.length : 0)})</summary>
      <div className="dashboard-room-overview"><strong>{occupiedAll.length} occupied</strong><span>{availableAll.length} available</span><IonButton fill="clear" routerLink="/rooms">View rooms</IonButton></div>
    </details>
  </WorkspacePage>;
};
