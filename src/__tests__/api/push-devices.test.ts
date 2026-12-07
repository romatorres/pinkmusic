/**
 * push-devices.test.ts
 *
 * Testes unitários para identificação amigável e gerenciamento de dispositivos Push:
 *   - parseUserAgentSummary e getDisplayDeviceName
 *   - GET /api/push/devices (visão admin vs employee e flag isCurrent sem expor token)
 *   - PATCH e DELETE /api/push/devices/[id] (renomear, pausar e excluir com controle de permissão)
 */

import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/auth";
import {
  getDisplayDeviceName,
  isGenericDeviceName,
  parseUserAgentSummary,
} from "@/lib/push-device";
import { GET as listDevices } from "@/app/api/push/devices/route";
import {
  PATCH as updateDevice,
  DELETE as deleteDevice,
} from "@/app/api/push/devices/[id]/route";

jest.mock("@/lib/prisma", () => ({
  __esModule: true,
  default: {
    pushSubscription: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

jest.mock("jose", () => ({
  jwtVerify: jest.fn(),
}));

jest.mock("@/lib/auth", () => {
  const actual = jest.requireActual("@/lib/auth");
  return {
    ...actual,
    requireStaff: jest.fn(),
  };
});

const mockRequireStaff = requireStaff as jest.Mock;
const mockFindMany = prisma.pushSubscription.findMany as jest.Mock;
const mockFindUnique = prisma.pushSubscription.findUnique as jest.Mock;
const mockUpdate = prisma.pushSubscription.update as jest.Mock;
const mockDelete = prisma.pushSubscription.delete as jest.Mock;

describe("Gerenciamento de Dispositivos Push", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("gera nomes amigáveis a partir do User-Agent e substitui nomes genéricos antigos", () => {
    const winChrome =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    const iphoneSafari =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

    expect(parseUserAgentSummary(winChrome)).toEqual({
      os: "Windows",
      browser: "Chrome",
      isMobile: false,
      label: "Windows · Chrome",
    });

    expect(parseUserAgentSummary(iphoneSafari)).toEqual({
      os: "iPhone",
      browser: "Safari",
      isMobile: true,
      label: "iPhone · Safari",
    });

    expect(isGenericDeviceName("Win32 (Desktop)")).toBe(true);
    expect(isGenericDeviceName("Celular do Balcão")).toBe(false);
    expect(getDisplayDeviceName("Win32 (Desktop)", winChrome)).toBe("Windows · Chrome");
    expect(getDisplayDeviceName("Celular do Balcão", iphoneSafari)).toBe(
      "Celular do Balcão"
    );
  });

  it("GET /api/push/devices lista todos para ADMIN, marca isCurrent e oculta o token bruto", async () => {
    mockRequireStaff.mockResolvedValueOnce({
      user: { userId: "admin-1", role: "ADMIN" },
      response: null,
    });
    mockFindMany.mockResolvedValueOnce([
      {
        id: "dev-1",
        token: "token-atual-123",
        deviceName: "Notebook Caixa",
        userAgent: "Windows Chrome",
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        user: { id: "admin-1", name: "Admin", email: "admin@pink.com", role: "ADMIN" },
      },
      {
        id: "dev-2",
        token: "token-outro-456",
        deviceName: "Celular Loja",
        userAgent: "Android Chrome",
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        user: { id: "emp-1", name: "Vendedor", email: "vend@pink.com", role: "EMPLOYEE" },
      },
    ]);

    const req = new NextRequest("http://localhost:3000/api/push/devices", {
      headers: { "x-push-token": "token-atual-123" },
    });

    const res = await listDevices(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.canManageAll).toBe(true);
    expect(json.data).toHaveLength(2);
    expect(json.data[0].isCurrent).toBe(true);
    expect(json.data[1].isCurrent).toBe(false);
    expect(json.data[0].token).toBeUndefined();
  });

  it("PATCH /api/push/devices/[id] permite ADMIN renomear e bloqueia EMPLOYEE de editar dispositivo de outro usuário", async () => {
    // EMPLOYEE tentando editar dispositivo de outro usuário -> 403
    mockRequireStaff.mockResolvedValueOnce({
      user: { userId: "emp-1", role: "EMPLOYEE" },
      response: null,
    });
    mockFindUnique.mockResolvedValueOnce({ id: "dev-admin", userId: "admin-1" });

    const forbiddenRes = await updateDevice(
      new NextRequest("http://localhost:3000/api/push/devices/dev-admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceName: "Novo Nome" }),
      }),
      { params: Promise.resolve({ id: "dev-admin" }) }
    );
    expect(forbiddenRes.status).toBe(403);

    // ADMIN renomeando qualquer dispositivo -> 200
    mockRequireStaff.mockResolvedValueOnce({
      user: { userId: "admin-1", role: "ADMIN" },
      response: null,
    });
    mockFindUnique.mockResolvedValueOnce({ id: "dev-emp", userId: "emp-1" });
    mockUpdate.mockResolvedValueOnce({
      id: "dev-emp",
      deviceName: "Celular Balcão",
      userAgent: null,
      enabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const okRes = await updateDevice(
      new NextRequest("http://localhost:3000/api/push/devices/dev-emp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceName: "Celular Balcão" }),
      }),
      { params: Promise.resolve({ id: "dev-emp" }) }
    );
    const okJson = await okRes.json();

    expect(okRes.status).toBe(200);
    expect(okJson.data.deviceName).toBe("Celular Balcão");
  });

  it("DELETE /api/push/devices/[id] permite ADMIN excluir qualquer dispositivo", async () => {
    mockRequireStaff.mockResolvedValueOnce({
      user: { userId: "admin-1", role: "ADMIN" },
      response: null,
    });
    mockFindUnique.mockResolvedValueOnce({ id: "dev-2", userId: "emp-1" });
    mockDelete.mockResolvedValueOnce({ id: "dev-2" });

    const res = await deleteDevice(
      new NextRequest("http://localhost:3000/api/push/devices/dev-2", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "dev-2" }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockDelete).toHaveBeenCalledWith({ where: { id: "dev-2" } });
  });
});
