/**
 * local-sales-pause.test.ts
 *
 * Testes unitários/de integração para o controle global de pausa de vendas locais:
 *   - getStoreSettings defaults e parsing
 *   - PUT/GET /api/settings validação de LOCAL_SALES_ENABLED e LOCAL_SALES_PAUSE_MESSAGE
 *   - Bloqueio em /api/orders, /api/shipping/calculate e /api/delivery/quote quando pausado
 */

import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import {
  DEFAULT_LOCAL_SALES_PAUSE_MESSAGE,
  getStoreSettings,
  SETTING_KEYS,
} from "@/lib/settings";
import { GET as getSettings, PUT as putSettings } from "@/app/api/settings/route";
import { GET as getPublicSettings } from "@/app/api/settings/public/route";
import { POST as createOrder } from "@/app/api/orders/route";
import { POST as calculateShippingRoute } from "@/app/api/shipping/calculate/route";
import { POST as deliveryQuoteRoute } from "@/app/api/delivery/quote/route";

jest.mock("@/lib/prisma", () => ({
  __esModule: true,
  default: {
    systemSetting: {
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
  },
}));

jest.mock("@/lib/auth", () => ({
  requireStaff: jest.fn().mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } }),
}));

jest.mock("@/lib/mercadopago", () => ({
  createPixPayment: jest.fn(),
}));

jest.mock("jose", () => ({
  jwtVerify: jest.fn(),
}));

const mockFindMany = prisma.systemSetting.findMany as jest.Mock;
const mockUpsert = prisma.systemSetting.upsert as jest.Mock;

describe("Controle Global de Vendas Locais (ativo/pausado)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("retorna valores padrão seguros quando não há registros no banco", async () => {
    mockFindMany.mockResolvedValueOnce([]);

    const settings = await getStoreSettings();

    expect(settings).toEqual({
      pixDiscountPercent: 5,
      localSalesEnabled: true,
      localSalesPauseMessage: "",
    });
  });

  it("interpreta corretamente LOCAL_SALES_ENABLED='false' e mensagem customizada", async () => {
    mockFindMany.mockResolvedValueOnce([
      { key: SETTING_KEYS.PIX_DISCOUNT_PERCENT, value: "7.5" },
      { key: SETTING_KEYS.LOCAL_SALES_ENABLED, value: "false" },
      { key: SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE, value: "Voltamos amanhã às 08h." },
    ]);

    const settings = await getStoreSettings();

    expect(settings).toEqual({
      pixDiscountPercent: 7.5,
      localSalesEnabled: false,
      localSalesPauseMessage: "Voltamos amanhã às 08h.",
    });
  });

  it("GET /api/settings/public retorna dados atualizados e header no-store", async () => {
    mockFindMany.mockResolvedValueOnce([
      { key: SETTING_KEYS.LOCAL_SALES_ENABLED, value: "false" },
      { key: SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE, value: "Em balanço." },
    ]);

    const res = await getPublicSettings();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("no-store");
    expect(json.data.localSalesEnabled).toBe(false);
    expect(json.data.localSalesPauseMessage).toBe("Em balanço.");
  });

  it("GET e PUT /api/settings validam e salvam LOCAL_SALES_ENABLED e mensagem", async () => {
    mockFindMany.mockResolvedValueOnce([]);
    const getRes = await getSettings(new NextRequest("http://localhost:3000/api/settings"));
    const getJson = await getRes.json();

    expect(getRes.status).toBe(200);
    expect(getJson.data.LOCAL_SALES_ENABLED).toBe("true");
    expect(getJson.data.LOCAL_SALES_PAUSE_MESSAGE).toBe("");

    // Valor inválido para LOCAL_SALES_ENABLED retorna 400
    const badReq = new NextRequest("http://localhost:3000/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ LOCAL_SALES_ENABLED: "talvez" }),
    });
    const badRes = await putSettings(badReq);
    expect(badRes.status).toBe(400);

    // Payload válido persiste via upsert
    mockUpsert.mockResolvedValue({});
    const okReq = new NextRequest("http://localhost:3000/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        LOCAL_SALES_ENABLED: "false",
        LOCAL_SALES_PAUSE_MESSAGE: "  Pausa para manutenção  ",
      }),
    });
    const okRes = await putSettings(okReq);
    expect(okRes.status).toBe(200);
    expect(mockUpsert).toHaveBeenCalledWith({
      where: { key: SETTING_KEYS.LOCAL_SALES_ENABLED },
      update: { value: "false" },
      create: { key: SETTING_KEYS.LOCAL_SALES_ENABLED, value: "false" },
    });
    expect(mockUpsert).toHaveBeenCalledWith({
      where: { key: SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE },
      update: { value: "Pausa para manutenção" },
      create: { key: SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE, value: "Pausa para manutenção" },
    });
  });

  it("POST /api/orders bloqueia criação de pedido (503) quando vendas locais estão pausadas", async () => {
    mockFindMany.mockResolvedValueOnce([
      { key: SETTING_KEYS.LOCAL_SALES_ENABLED, value: "false" },
      { key: SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE, value: "" },
    ]);

    const req = new NextRequest("http://localhost:3000/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: "prod-1",
        customerName: "Cliente",
        customerPhone: "75999999999",
        deliveryType: "delivery",
      }),
    });

    const res = await createOrder(req);
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json.success).toBe(false);
    expect(json.code).toBe("LOCAL_SALES_PAUSED");
    expect(json.error).toBe(DEFAULT_LOCAL_SALES_PAUSE_MESSAGE);
  });

  it("POST /api/shipping/calculate e /api/delivery/quote bloqueiam (503) quando pausado", async () => {
    mockFindMany.mockResolvedValueOnce([
      { key: SETTING_KEYS.LOCAL_SALES_ENABLED, value: "false" },
      { key: SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE, value: "Delivery pausado hoje." },
    ]);

    const shipRes = await calculateShippingRoute(
      new NextRequest("http://localhost:3000/api/shipping/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zipCode: "44002000" }),
      })
    );
    const shipJson = await shipRes.json();

    expect(shipRes.status).toBe(503);
    expect(shipJson.available).toBe(false);
    expect(shipJson.reason).toBe("LOCAL_SALES_PAUSED");
    expect(shipJson.message).toBe("Delivery pausado hoje.");

    mockFindMany.mockResolvedValueOnce([
      { key: SETTING_KEYS.LOCAL_SALES_ENABLED, value: "false" },
      { key: SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE, value: "Delivery pausado hoje." },
    ]);

    const quoteRes = await deliveryQuoteRoute(
      new NextRequest("http://localhost:3000/api/delivery/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zipCode: "44002000" }),
      })
    );
    const quoteJson = await quoteRes.json();

    expect(quoteRes.status).toBe(503);
    expect(quoteJson.success).toBe(false);
    expect(quoteJson.code).toBe("LOCAL_SALES_PAUSED");
    expect(quoteJson.error).toBe("Delivery pausado hoje.");
  });
});
