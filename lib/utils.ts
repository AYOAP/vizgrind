import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPounds(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "-";
  return `${Number.isInteger(value) ? value : value.toFixed(1)} lb`;
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
