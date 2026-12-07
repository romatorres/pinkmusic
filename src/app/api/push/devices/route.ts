import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { isAdminRole, requireStaff } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireStaff(request);
    if (auth.response) {
      return auth.response;
    }

    const userId = auth.user!.userId;
    const isAdmin = isAdminRole(auth.user!.role);
    const currentToken = request.headers.get("x-push-token")?.trim() || null;

    const devices = await prisma.pushSubscription.findMany({
      where: isAdmin ? undefined : { userId },
      select: {
        id: true,
        token: true,
        deviceName: true,
        userAgent: true,
        enabled: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // Nunca expõe o token bruto FCM na resposta — retorna apenas flag isCurrent
    const safeDevices = devices.map(({ token, ...rest }) => ({
      ...rest,
      isCurrent: Boolean(currentToken && token === currentToken),
    }));

    return NextResponse.json({
      success: true,
      data: safeDevices,
      canManageAll: isAdmin,
    });
  } catch (error) {
    console.error("[GET /api/push/devices] Erro:", error);
    return NextResponse.json(
      { success: false, error: "Erro ao listar dispositivos." },
      { status: 500 }
    );
  }
}
