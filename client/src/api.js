import axios from "axios";

export const apiBase = import.meta.env.VITE_API_URL || "/api";

export const api = axios.create({
  baseURL: apiBase,
  withCredentials: true,
});

export function formatCurrencyAmount(amountMajor, currency = "USD") {
  const num = Number(amountMajor || 0);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: String(currency || "USD").toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency} ${num.toFixed(2)}`;
  }
}

export function formatShortDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
