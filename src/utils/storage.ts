import type {
  HistoryEntry,
  InventoryItem,
  MonitorAlertRule,
  RadarListing,
} from "../types/radar";

const KEYS = {
  inventory: "radar_pvsr_inventory_v2",
  favorites: "radar_pvsr_favorites_v2",
  history: "radar_pvsr_history_v2",
  alerts: "radar_pvsr_alerts_v2",
  realListings: "radar_pvsr_real_listings_v1",
} as const;

function safeLoad<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSave<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in restricted iframe environments
  }
}

export function loadInventory(): InventoryItem[] {
  return safeLoad<InventoryItem[]>(KEYS.inventory, []);
}

export function saveInventory(items: InventoryItem[]): void {
  safeSave(KEYS.inventory, items);
}

export function loadFavorites(): string[] {
  return safeLoad<string[]>(KEYS.favorites, []);
}

export function saveFavorites(ids: string[]): void {
  safeSave(KEYS.favorites, ids);
}

export function loadHistory(): HistoryEntry[] {
  return safeLoad<HistoryEntry[]>(KEYS.history, []);
}

export function saveHistory(entries: HistoryEntry[]): void {
  safeSave(KEYS.history, entries.slice(0, 60));
}

export function loadAlertRules(): MonitorAlertRule[] {
  return safeLoad<MonitorAlertRule[]>(KEYS.alerts, []);
}

export function saveAlertRules(rules: MonitorAlertRule[]): void {
  safeSave(KEYS.alerts, rules);
}

export function loadRealListings(): RadarListing[] {
  return safeLoad<RadarListing[]>(KEYS.realListings, []);
}

export function saveRealListings(listings: RadarListing[]): void {
  safeSave(KEYS.realListings, listings.slice(0, 40));
}
