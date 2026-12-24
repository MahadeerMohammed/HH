import { IonButton, IonDatetime, IonIcon } from "@ionic/react";
import { useEffect, useRef, useState } from "react";
import {
  calendarOutline,
  chevronBackOutline,
  chevronDownOutline,
  chevronForwardOutline,
  chevronUpOutline,
  filterOutline,
  refreshOutline
} from "ionicons/icons";

export type FinanceFilterPeriod = "daily" | "weekly" | "monthly" | "yearly" | "custom" | "all";

interface PageState {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

interface FinanceListFilterProps {
  period: FinanceFilterPeriod;
  fromDate: string;
  toDate: string;
  open: boolean;
  loading: boolean;
  pageState: PageState;
  onPeriodChange: (period: FinanceFilterPeriod) => void;
  onFromDateChange: (value: string) => void;
  onToDateChange: (value: string) => void;
  onOpenChange: (open: boolean) => void;
  onApply: () => void;
  onReset: () => void;
  onPageChange: (page: number) => void;
}

const periodLabels: Record<FinanceFilterPeriod, string> = {
  daily: "Today",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
  custom: "Date Range",
  all: "All"
};

interface DatePickerPosition {
  top: number;
  left: number;
  width: number;
  placement: "above" | "below";
}

export const FinanceListFilter = ({
  period,
  fromDate,
  toDate,
  open,
  loading,
  pageState,
  onPeriodChange,
  onFromDateChange,
  onToDateChange,
  onOpenChange,
  onApply,
  onReset,
  onPageChange
}: FinanceListFilterProps) => {
  const pageNumber = pageState.totalPages === 0 ? 0 : pageState.page + 1;
  const periodOptions = Object.entries(periodLabels) as Array<[FinanceFilterPeriod, string]>;
  const [activeDatePicker, setActiveDatePicker] = useState<"from" | "to" | null>(null);
  const [datePickerPosition, setDatePickerPosition] = useState<DatePickerPosition | null>(null);
  const fromDateButtonRef = useRef<HTMLButtonElement>(null);
  const toDateButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      setActiveDatePicker(null);
      setDatePickerPosition(null);
    }
  }, [open]);

  const toggleDatePicker = (target: "from" | "to", trigger: HTMLButtonElement | null) => {
    if (!trigger) {
      return;
    }

    if (activeDatePicker === target) {
      setActiveDatePicker(null);
      setDatePickerPosition(null);
      return;
    }

    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const calendarHeight = 360;
    const calendarWidth = Math.min(Math.max(rect.width, 300), window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - calendarWidth - 12);
    const opensBelow = window.innerHeight - rect.bottom >= calendarHeight + gap || rect.top < calendarHeight + gap;
    const top = opensBelow ? rect.bottom + gap : Math.max(12, rect.top - calendarHeight - gap);

    setActiveDatePicker(target);
    setDatePickerPosition({
      top,
      left,
      width: calendarWidth,
      placement: opensBelow ? "below" : "above"
    });
  };

  const handleDateChange = (target: "from" | "to", value: string | string[] | null | undefined) => {
    const selectedValue = Array.isArray(value) ? value[0] : value;
    if (!selectedValue) {
      return;
    }

    const selectedDate = selectedValue.slice(0, 10);
    if (target === "from") {
      onFromDateChange(selectedDate);
    } else {
      onToDateChange(selectedDate);
    }
    setActiveDatePicker(null);
    setDatePickerPosition(null);
  };

  return (
    <>
      {open ? (
        <button
          type="button"
          className="finance-list-filter__backdrop"
          aria-label="Close filters"
          onClick={() => onOpenChange(false)}
        />
      ) : null}
      <section className={["finance-list-filter", open ? "finance-list-filter--open" : ""].filter(Boolean).join(" ")}>
        <header className="finance-list-filter__header">
          <button
            type="button"
            className="finance-list-filter__toggle"
            onClick={() => onOpenChange(!open)}
            aria-expanded={open}
          >
            <IonIcon icon={filterOutline} aria-hidden="true" />
            <span>Filters</span>
            <IonIcon icon={open ? chevronUpOutline : chevronDownOutline} aria-hidden="true" />
          </button>
          <div className="finance-list-filter__summary">
            <span>{periodLabels[period]}</span>
            <span>{pageState.size} per page</span>
          </div>
        </header>

        {open ? (
          <div className="finance-list-filter__body">
            <div className="field">
              <span>List Range</span>
              <div className="finance-list-filter__periods" role="group" aria-label="List range">
                {periodOptions.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={["finance-list-filter__period", period === value ? "finance-list-filter__period--active" : ""]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => {
                      onPeriodChange(value);
                      if (value !== "custom") {
                        setActiveDatePicker(null);
                        setDatePickerPosition(null);
                      }
                    }}
                    disabled={loading}
                    aria-pressed={period === value}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="field">
              <span>From Date</span>
              <div className="finance-list-filter__date">
                <button
                  ref={fromDateButtonRef}
                  type="button"
                  className="finance-list-filter__date-button"
                  onClick={() => toggleDatePicker("from", fromDateButtonRef.current)}
                  disabled={loading || period !== "custom"}
                  aria-expanded={activeDatePicker === "from"}
                >
                  <span>{fromDate || "Select date"}</span>
                  <IonIcon icon={calendarOutline} aria-hidden="true" />
                </button>
              </div>
            </label>

            <label className="field">
              <span>To Date</span>
              <div className="finance-list-filter__date">
                <button
                  ref={toDateButtonRef}
                  type="button"
                  className="finance-list-filter__date-button"
                  onClick={() => toggleDatePicker("to", toDateButtonRef.current)}
                  disabled={loading || period !== "custom"}
                  aria-expanded={activeDatePicker === "to"}
                >
                  <span>{toDate || "Select date"}</span>
                  <IonIcon icon={calendarOutline} aria-hidden="true" />
                </button>
              </div>
            </label>

            {activeDatePicker && datePickerPosition ? (
              <div
                className={[
                  "finance-list-filter__calendar",
                  `finance-list-filter__calendar--${datePickerPosition.placement}`
                ].join(" ")}
                style={{
                  top: `${datePickerPosition.top}px`,
                  left: `${datePickerPosition.left}px`,
                  width: `${datePickerPosition.width}px`
                }}
              >
                <IonDatetime
                  presentation="date"
                  value={activeDatePicker === "from" ? fromDate || undefined : toDate || undefined}
                  showDefaultButtons={false}
                  onIonChange={(event) => handleDateChange(activeDatePicker, event.detail.value)}
                />
              </div>
            ) : null}

            <div className="finance-list-filter__actions">
              <IonButton
                onClick={() => {
                  onApply();
                  onOpenChange(false);
                }}
                disabled={loading}
              >
                <IonIcon icon={calendarOutline} slot="start" />
                Apply
              </IonButton>
              <IonButton fill="outline" color="dark" onClick={onReset} disabled={loading}>
                <IonIcon icon={refreshOutline} slot="start" />
                Reset
              </IonButton>
            </div>
          </div>
        ) : null}

      </section>
      <footer className="finance-list-pagination">
        <IonButton
          fill="outline"
          color="dark"
          onClick={() => onPageChange(pageState.page - 1)}
          disabled={loading || pageState.first || pageState.totalPages === 0}
        >
          <IonIcon icon={chevronBackOutline} slot="start" />
          Prev
        </IonButton>
        <span>
          Page {pageNumber} of {pageState.totalPages} | {pageState.totalElements} records
        </span>
        <IonButton
          fill="outline"
          color="dark"
          onClick={() => onPageChange(pageState.page + 1)}
          disabled={loading || pageState.last || pageState.totalPages === 0}
        >
          Next
          <IonIcon icon={chevronForwardOutline} slot="end" />
        </IonButton>
      </footer>
    </>
  );
};
