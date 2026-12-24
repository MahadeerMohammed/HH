import type { FinanceFilterPeriod } from "../components/FinanceListFilter";

export interface SavedFinanceListFilter {
  period: FinanceFilterPeriod;
  fromDate: string;
  toDate: string;
}

const defaultFilter: SavedFinanceListFilter = {
  period: "daily",
  fromDate: "",
  toDate: ""
};

const storageKey = (list: "revenue" | "expenses") => `hotelhub.${list}.filter.v1`;

export const readFinanceListFilter = (list: "revenue" | "expenses"): SavedFinanceListFilter => {
  try {
    const value = localStorage.getItem(storageKey(list));
    if (!value) {
      return defaultFilter;
    }

    const parsed = JSON.parse(value) as Partial<SavedFinanceListFilter>;
    const validPeriods: FinanceFilterPeriod[] = ["daily", "weekly", "monthly", "yearly", "custom", "all"];
    return {
      period: validPeriods.includes(parsed.period as FinanceFilterPeriod) ? parsed.period as FinanceFilterPeriod : "daily",
      fromDate: typeof parsed.fromDate === "string" ? parsed.fromDate : "",
      toDate: typeof parsed.toDate === "string" ? parsed.toDate : ""
    };
  } catch {
    return defaultFilter;
  }
};

export const saveFinanceListFilter = (list: "revenue" | "expenses", filter: SavedFinanceListFilter) => {
  try {
    localStorage.setItem(storageKey(list), JSON.stringify(filter));
  } catch {
    // Keep filtering usable if browser storage is unavailable.
  }
};

export const clearFinanceListFilter = (list: "revenue" | "expenses") => {
  try {
    localStorage.removeItem(storageKey(list));
  } catch {
    // Keep reset usable if browser storage is unavailable.
  }
};
