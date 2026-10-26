import { IonButton, IonSpinner } from "@ionic/react";
import { useEffect, useMemo, useState } from "react";
import { MetricCard } from "../components/MetricCard";
import { SectionCard } from "../components/SectionCard";
import { WorkspacePage } from "../components/WorkspacePage";
import { useAuth } from "../contexts/AuthContext";
import { formatCurrency, formatDate, formatPercent } from "../lib/formatters";
import type { DashboardSummary, ExpenseCategory, ExpenseEntry, ReportResponse, RevenueEntry, Room } from "../types";

interface DashboardData {
  summary: DashboardSummary;
  rooms: Room[];
  revenueEntries: RevenueEntry[];
  expenses: ExpenseEntry[];
  report: ReportResponse;
}

interface BookingOverview {
  bookingGroupId: string;
  guestName: string;
  checkInDate: string;
  checkInTime: string;
  activeRooms: string[];
  checkedOutRooms: string[];
  checkoutEntries: RevenueEntry[];
  totalRevenue: number;
  lastActivity: string;
}

const expenseCategoryLabels: Record<ExpenseCategory, string> = {
  HOUSEKEEPING: "Housekeeping",
  MAINTENANCE: "Maintenance",
  UTILITIES: "Utilities",
  PAYROLL: "Payroll",
  SOFTWARE: "Software",
  MARKETING: "Marketing",
  TAX: "Tax",
  OTHER: "Other"
};

const buildBookingOverview = (entries: RevenueEntry[]): BookingOverview[] => {
  const groups = new Map<string, BookingOverview>();

  entries.forEach((entry) => {
    let group = groups.get(entry.bookingGroupId);
    if (!group) {
      group = {
        bookingGroupId: entry.bookingGroupId,
        guestName: entry.guestName,
        checkInDate: entry.checkInDate,
        checkInTime: entry.checkInTime,
        activeRooms: [],
        checkedOutRooms: [],
        checkoutEntries: [],
        totalRevenue: 0,
        lastActivity: entry.createdAt
      };
      groups.set(entry.bookingGroupId, group);
    }

    if (entry.checkingOut) {
      if (!group.checkedOutRooms.includes(entry.roomNumber)) {
        group.checkedOutRooms.push(entry.roomNumber);
      }
      group.checkoutEntries.push(entry);
    } else if (!group.activeRooms.includes(entry.roomNumber)) {
      group.activeRooms.push(entry.roomNumber);
    }

    group.totalRevenue += entry.grossRevenue;
    if (new Date(entry.createdAt).getTime() > new Date(group.lastActivity).getTime()) {
      group.lastActivity = entry.createdAt;
    }
  });

  return Array.from(groups.values()).sort(
    (first, second) => new Date(second.lastActivity).getTime() - new Date(first.lastActivity).getTime()
  );
};

const isWithin = (date: string | null, fromDate: string, toDate: string) =>
  !!date && date >= fromDate && date <= toDate;

export const DashboardPage = () => {
  const { apiRequest } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadDashboard = async () => {
      setLoading(true);
      setError(null);

      try {
        const [summary, rooms, revenueEntries] = await Promise.all([
          apiRequest<DashboardSummary>("/api/v1/dashboard"),
          apiRequest<Room[]>("/api/v1/rooms"),
          apiRequest<RevenueEntry[]>("/api/v1/revenue")
        ]);
        const range = new URLSearchParams({ fromDate: summary.fromDate, toDate: summary.toDate }).toString();
        const [expenses, report] = await Promise.all([
          apiRequest<ExpenseEntry[]>(`/api/v1/expenses?${range}`),
          apiRequest<ReportResponse>(`/api/v1/reports?${range}`)
        ]);

        if (!cancelled) {
          setData({ summary, rooms, revenueEntries, expenses, report });
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load dashboard insights.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [apiRequest]);

  const bookingGroups = useMemo(() => buildBookingOverview(data?.revenueEntries ?? []), [data?.revenueEntries]);

  const expensesByCategory = useMemo(() => {
    const totals = new Map<ExpenseCategory, number>();
    (data?.expenses ?? []).forEach((expense) => {
      totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amount);
    });
    return Array.from(totals.entries()).sort((first, second) => second[1] - first[1]);
  }, [data?.expenses]);

  if (loading) {
    return (
      <WorkspacePage title="Overview" description="A structured view of performance, expenses, and room activity.">
        <div className="centered-state centered-state--panel">
          <IonSpinner name="crescent" />
          <p>Loading business overview...</p>
        </div>
      </WorkspacePage>
    );
  }

  const summary = data?.summary;
  const activeRooms = data?.rooms.filter((room) => room.status === "OCCUPIED") ?? [];
  const availableRooms = data?.rooms.filter((room) => room.status === "AVAILABLE") ?? [];
  const activeBookings = bookingGroups.filter((booking) => booking.activeRooms.length > 0);
  const checkedOutRoomsThisPeriod = (data?.revenueEntries ?? []).filter(
    (entry) => entry.checkingOut && isWithin(entry.checkoutDate, summary?.fromDate ?? "", summary?.toDate ?? "")
  );
  const recentCheckouts = bookingGroups
    .map((booking) => ({
      ...booking,
      periodCheckouts: booking.checkoutEntries.filter((entry) =>
        isWithin(entry.checkoutDate, summary?.fromDate ?? "", summary?.toDate ?? "")
      )
    }))
    .filter((booking) => booking.periodCheckouts.length > 0)
    .sort((first, second) =>
      (second.periodCheckouts[0]?.checkoutDate ?? "").localeCompare(first.periodCheckouts[0]?.checkoutDate ?? "")
    )
    .slice(0, 5);

  const roomExpenses = (data?.expenses ?? []).filter((expense) => expense.roomId !== null)
    .reduce((total, expense) => total + expense.amount, 0);
  const propertyExpenses = (data?.expenses ?? []).filter((expense) => expense.roomId === null)
    .reduce((total, expense) => total + expense.amount, 0);
  const profitMargin = summary && summary.grossRevenue > 0
    ? (summary.netProfit / summary.grossRevenue) * 100
    : 0;

  return (
    <WorkspacePage
      title="Business Overview"
      className="dashboard-page"
      description="Monthly financial performance, current room operations, and recent guest activity."
      actions={<IonButton fill="outline" color="dark" routerLink="/reports">Open Full Report</IonButton>}
      notices={error ? <div className="alert alert--danger">{error}</div> : null}
    >
      {summary ? (
        <div className="dashboard-hierarchy">
          <section className="dashboard-finance-hero" aria-labelledby="dashboard-finance-title">
            <div className="dashboard-finance-hero__topline">
              <span className="dashboard-kicker">01 / Financial position</span>
              <span>{formatDate(summary.fromDate)} – {formatDate(summary.toDate)}</span>
            </div>
            <div className="dashboard-finance-hero__main">
              <div>
                <h2 id="dashboard-finance-title">Net result this month</h2>
                <strong>{formatCurrency(summary.netProfit)}</strong>
                <p>Gross revenue less operating expenses and revenue costs.</p>
              </div>
              <span className={summary.netProfit >= 0 ? "dashboard-result-tag dashboard-result-tag--positive" : "dashboard-result-tag dashboard-result-tag--negative"}>
                {summary.netProfit >= 0 ? "Operating surplus" : "Operating deficit"}
              </span>
            </div>
            <div className="dashboard-finance-hero__breakdown">
              <div><span>Gross revenue</span><strong>{formatCurrency(summary.grossRevenue)}</strong></div>
              <div><span>Operating expenses</span><strong>{formatCurrency(summary.operatingExpenses)}</strong></div>
              {summary.revenueCosts !== 0 ? (
                <div><span>Revenue costs</span><strong>{formatCurrency(summary.revenueCosts)}</strong></div>
              ) : null}
              <div><span>Profit margin</span><strong>{formatPercent(profitMargin)}</strong></div>
            </div>
          </section>

          <section className="dashboard-level" aria-labelledby="dashboard-operations-title">
            <header className="dashboard-level__header">
              <div><span className="dashboard-kicker">02 / Live operations</span><h2 id="dashboard-operations-title">Rooms and bookings</h2></div>
              <span className="dashboard-period-label">Current status</span>
            </header>
            <div className="dashboard-operations-summary">
              <article className="dashboard-operations-summary__lead">
                <span>Room occupancy</span>
                <strong>{formatPercent(summary.occupancyRate)}</strong>
                <small>{activeRooms.length} occupied out of {data?.rooms.length ?? 0} active rooms</small>
              </article>
              <div className="dashboard-operations-summary__counts">
                <div><span>Occupied rooms</span><strong>{activeRooms.length}</strong></div>
                <div><span>Available rooms</span><strong>{availableRooms.length}</strong></div>
                <div><span>Active bookings</span><strong>{activeBookings.length}</strong></div>
                <div><span>Rooms checked out this month</span><strong>{checkedOutRoomsThisPeriod.length}</strong></div>
              </div>
            </div>

            <div className="dashboard-detail-grid">
              <SectionCard title="Current active bookings" subtitle="Guests with one or more rooms still checked in.">
                {activeBookings.length > 0 ? (
                  <div className="dashboard-record-list">
                    {activeBookings.slice(0, 6).map((booking) => (
                      <article className="dashboard-record" key={booking.bookingGroupId}>
                        <div className="dashboard-record__main">
                          <strong>{booking.guestName}</strong>
                          <span>Rooms {booking.activeRooms.join(", ")}</span>
                          {booking.checkedOutRooms.length > 0 ? (
                            <small>Also checked out: {booking.checkedOutRooms.join(", ")}</small>
                          ) : null}
                        </div>
                        <div className="dashboard-record__meta">
                          <span className="status-pill status-pill--occupied">Active</span>
                          <small>Since {formatDate(booking.checkInDate)}</small>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : <p className="dashboard-empty">There are no active bookings.</p>}
              </SectionCard>

              <SectionCard title="Recent checkouts" subtitle="Room checkouts recorded during this month.">
                {recentCheckouts.length > 0 ? (
                  <div className="dashboard-record-list">
                    {recentCheckouts.map((booking) => {
                      const checkoutDates = booking.periodCheckouts
                        .map((entry) => entry.checkoutDate ?? "")
                        .filter(Boolean)
                        .sort();
                      const checkoutDate = checkoutDates[checkoutDates.length - 1] ?? "";
                      const roomNumbers = Array.from(new Set(booking.periodCheckouts.map((entry) => entry.roomNumber)));
                      return (
                        <article className="dashboard-record" key={booking.bookingGroupId}>
                          <div className="dashboard-record__main">
                            <strong>{booking.guestName}</strong>
                            <span>Room{roomNumbers.length === 1 ? "" : "s"} {roomNumbers.join(", ")}</span>
                          </div>
                          <div className="dashboard-record__meta">
                            <span className="status-pill status-pill--available">Checked out</span>
                            <small>{checkoutDate ? formatDate(checkoutDate) : "Date unavailable"}</small>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : <p className="dashboard-empty">No rooms checked out in this reporting period.</p>}
              </SectionCard>
            </div>
          </section>

          <section className="dashboard-level" aria-labelledby="dashboard-financial-insights-title">
            <header className="dashboard-level__header">
              <div><span className="dashboard-kicker">03 / Financial detail</span><h2 id="dashboard-financial-insights-title">Where revenue and expenses come from</h2></div>
              <span className="dashboard-period-label">Month to date</span>
            </header>
            <div className="metrics-grid dashboard-finance-metrics">
              <MetricCard label="Gross revenue" value={formatCurrency(summary.grossRevenue)} tone="success" />
              <MetricCard label="Operating expenses" value={formatCurrency(summary.operatingExpenses)} tone="warning" />
              <MetricCard label="Room-assigned expenses" value={formatCurrency(roomExpenses)} />
              <MetricCard label="Property expenses" value={formatCurrency(propertyExpenses)} />
            </div>

            <div className="dashboard-detail-grid">
              <SectionCard title="Expenses by category" subtitle="Operating expenses posted in the current month.">
                {expensesByCategory.length > 0 ? (
                  <div className="dashboard-breakdown-list">
                    {expensesByCategory.map(([category, amount]) => (
                      <div className="dashboard-breakdown-row" key={category}>
                        <span>{expenseCategoryLabels[category]}</span>
                        <strong>{formatCurrency(amount)}</strong>
                      </div>
                    ))}
                  </div>
                ) : <p className="dashboard-empty">No expenses recorded in this reporting period.</p>}
              </SectionCard>

              <SectionCard title="Room performance" subtitle="Revenue, room-assigned expenses, and result for each active room.">
                {data?.report.roomPerformance.length ? (
                  <div className="dashboard-breakdown-list">
                    {data.report.roomPerformance.map((room) => (
                      <div className="dashboard-room-performance" key={room.roomId}>
                        <div><strong>Room {room.roomNumber}</strong><small>{room.roomType}</small></div>
                        <div><span>Revenue</span><strong>{formatCurrency(room.revenue)}</strong></div>
                        <div><span>Expenses</span><strong>{formatCurrency(room.expenses)}</strong></div>
                        <div><span>Result</span><strong className={room.profit < 0 ? "dashboard-negative" : ""}>{formatCurrency(room.profit)}</strong></div>
                      </div>
                    ))}
                  </div>
                ) : <p className="dashboard-empty">No room performance data available.</p>}
              </SectionCard>
            </div>

            <SectionCard title="Latest expenses" subtitle="Most recent expenses included in this month’s totals.">
              {data?.expenses.length ? (
                <div className="dashboard-expense-list">
                  {[...data.expenses]
                    .sort((first, second) => second.expenseDate.localeCompare(first.expenseDate))
                    .slice(0, 5)
                    .map((expense) => (
                      <div className="dashboard-expense-row" key={expense.id}>
                        <div><strong>{expense.vendorName}</strong><small>{expenseCategoryLabels[expense.category]} · {expense.roomNumber ? `Room ${expense.roomNumber}` : "Property-wide"}</small></div>
                        <div><strong>{formatCurrency(expense.amount)}</strong><small>{formatDate(expense.expenseDate)}</small></div>
                      </div>
                    ))}
                </div>
              ) : <p className="dashboard-empty">No expense entries to show.</p>}
            </SectionCard>
          </section>
        </div>
      ) : null}
    </WorkspacePage>
  );
};
