"use client";

import { useState, useEffect, useCallback } from "react";

export const DEFAULT_LOCAL_SALES_PAUSE_MESSAGE =
  "As vendas locais (delivery e retirada na loja) estão temporariamente pausadas. Compras pelo Mercado Livre continuam disponíveis normalmente.";

export interface PublicStoreSettings {
  pixDiscountPercent: number;
  localSalesEnabled: boolean;
  localSalesPauseMessage: string;
}

export interface StoreSettingsHookResult extends PublicStoreSettings {
  loading: boolean;
  effectivePauseMessage: string;
  refresh: () => Promise<void>;
}

const DEFAULT_SETTINGS: PublicStoreSettings = {
  pixDiscountPercent: 5,
  localSalesEnabled: true,
  localSalesPauseMessage: "",
};

let cachedSettings: PublicStoreSettings | null = null;
let cacheTimestamp: number | null = null;
let inFlightFetch: Promise<PublicStoreSettings> | null = null;
const CACHE_DURATION_MS = 30 * 1000; // 30 segundos para refletir pausas/retomadas rapidamente

export function invalidateStoreSettingsCache() {
  cachedSettings = null;
  cacheTimestamp = null;
}

async function fetchPublicSettings(force = false): Promise<PublicStoreSettings> {
  const now = Date.now();
  if (
    !force &&
    cachedSettings !== null &&
    cacheTimestamp !== null &&
    now - cacheTimestamp < CACHE_DURATION_MS
  ) {
    return cachedSettings;
  }

  if (!force && inFlightFetch) {
    return inFlightFetch;
  }

  inFlightFetch = (async () => {
    try {
      const res = await fetch("/api/settings/public", { cache: "no-store" });
      const data = await res.json();
      if (data.success && data.data) {
        const next: PublicStoreSettings = {
          pixDiscountPercent:
            typeof data.data.pixDiscountPercent === "number"
              ? data.data.pixDiscountPercent
              : 5,
          localSalesEnabled:
            typeof data.data.localSalesEnabled === "boolean"
              ? data.data.localSalesEnabled
              : true,
          localSalesPauseMessage:
            typeof data.data.localSalesPauseMessage === "string"
              ? data.data.localSalesPauseMessage
              : "",
        };
        cachedSettings = next;
        cacheTimestamp = Date.now();
        return next;
      }
    } catch {
      // Mantém cache ou fallback padrão em caso de erro de rede
    } finally {
      inFlightFetch = null;
    }

    return cachedSettings ?? DEFAULT_SETTINGS;
  })();

  return inFlightFetch;
}

export function useStoreSettings(): StoreSettingsHookResult {
  const [settings, setSettings] = useState<PublicStoreSettings>(
    cachedSettings ?? DEFAULT_SETTINGS
  );
  const [loading, setLoading] = useState<boolean>(cachedSettings === null);

  const refresh = useCallback(async () => {
    const next = await fetchPublicSettings(true);
    setSettings(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    fetchPublicSettings().then((next) => {
      if (active) {
        setSettings(next);
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const effectivePauseMessage =
    settings.localSalesPauseMessage.trim() || DEFAULT_LOCAL_SALES_PAUSE_MESSAGE;

  return {
    ...settings,
    loading,
    effectivePauseMessage,
    refresh,
  };
}

export function usePixDiscount(): StoreSettingsHookResult {
  return useStoreSettings();
}
