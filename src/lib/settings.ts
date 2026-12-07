import prisma from "@/lib/prisma";

export const SETTING_KEYS = {
  PIX_DISCOUNT_PERCENT: "PIX_DISCOUNT_PERCENT",
  LOCAL_SALES_ENABLED: "LOCAL_SALES_ENABLED",
  LOCAL_SALES_PAUSE_MESSAGE: "LOCAL_SALES_PAUSE_MESSAGE",
} as const;

export const ALLOWED_SETTING_KEYS = [
  SETTING_KEYS.PIX_DISCOUNT_PERCENT,
  SETTING_KEYS.LOCAL_SALES_ENABLED,
  SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE,
] as const;

export type SettingKey = (typeof ALLOWED_SETTING_KEYS)[number];

export const DEFAULT_LOCAL_SALES_PAUSE_MESSAGE =
  "As vendas locais (delivery e retirada na loja) estão temporariamente pausadas. Compras pelo Mercado Livre continuam disponíveis normalmente.";

export interface StoreSettings {
  pixDiscountPercent: number;
  localSalesEnabled: boolean;
  localSalesPauseMessage: string;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  pixDiscountPercent: 5,
  localSalesEnabled: true,
  localSalesPauseMessage: "",
};

/**
 * Busca todas as configurações públicas/operacionais da loja no banco
 * com fallback seguro para não quebrar o fluxo em caso de ausência de registros.
 */
export async function getStoreSettings(): Promise<StoreSettings> {
  try {
    const rows = await prisma.systemSetting.findMany({
      where: {
        key: { in: [...ALLOWED_SETTING_KEYS] },
      },
    });

    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }

    const rawDiscount = map[SETTING_KEYS.PIX_DISCOUNT_PERCENT];
    const parsedDiscount = rawDiscount !== undefined ? parseFloat(rawDiscount) : 5;
    const pixDiscountPercent =
      isNaN(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 100
        ? 5
        : parsedDiscount;

    const rawLocalEnabled = map[SETTING_KEYS.LOCAL_SALES_ENABLED];
    const localSalesEnabled =
      rawLocalEnabled === undefined ? true : rawLocalEnabled !== "false";

    const localSalesPauseMessage =
      map[SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE]?.trim() || "";

    return {
      pixDiscountPercent,
      localSalesEnabled,
      localSalesPauseMessage,
    };
  } catch (error) {
    console.error("[getStoreSettings] Erro ao buscar configurações:", error);
    return { ...DEFAULT_STORE_SETTINGS };
  }
}

export function getEffectivePauseMessage(customMessage?: string | null): string {
  const trimmed = customMessage?.trim();
  return trimmed ? trimmed : DEFAULT_LOCAL_SALES_PAUSE_MESSAGE;
}
