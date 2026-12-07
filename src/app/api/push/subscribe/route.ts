import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/auth";
import { z } from "zod";
import { isGenericDeviceName, parseUserAgentSummary } from "@/lib/push-device";

const subscribeSchema = z.object({
  token: z.string().min(10, "Token FCM inválido"),
  deviceName: z.string().max(60).optional(),
  isCustomName: z.boolean().optional(),
  userAgent: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requireStaff(request);
    if (auth.response) {
      return auth.response;
    }

    const userId = auth.user!.userId;
    const body = await request.json();
    const parsed = subscribeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Dados inválidos", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { token, deviceName, isCustomName, userAgent } = parsed.data;
    const trimmedName = deviceName?.trim() || "";
    const resolvedAutoName = parseUserAgentSummary(userAgent).label;

    const existing = await prisma.pushSubscription.findUnique({
      where: { token },
      select: { id: true, deviceName: true },
    });

    // Se o aparelho já possui um apelido personalizado e o usuário não informou novo nome, preserva o apelido
    const finalDeviceName =
      isCustomName && trimmedName
        ? trimmedName
        : existing?.deviceName && !isGenericDeviceName(existing.deviceName)
          ? existing.deviceName
          : trimmedName && !isGenericDeviceName(trimmedName)
            ? trimmedName
            : resolvedAutoName;

    // Upsert idempotente do token associado ao usuário autenticado
    const subscription = await prisma.pushSubscription.upsert({
      where: { token },
      update: {
        userId,
        deviceName: finalDeviceName,
        userAgent: userAgent || null,
        enabled: true,
        updatedAt: new Date(),
      },
      create: {
        userId,
        token,
        deviceName: finalDeviceName,
        userAgent: userAgent || null,
        enabled: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        id: subscription.id,
        deviceName: subscription.deviceName,
        enabled: subscription.enabled,
      },
    });
  } catch (error) {
    console.error("[POST /api/push/subscribe] Erro:", error);
    return NextResponse.json(
      { success: false, error: "Erro interno ao registrar dispositivo." },
      { status: 500 }
    );
  }
}
