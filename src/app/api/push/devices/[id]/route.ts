import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { isAdminRole, requireStaff } from "@/lib/auth";
import { z } from "zod";

const updateDeviceSchema = z
  .object({
    deviceName: z
      .string()
      .trim()
      .min(2, "O nome do dispositivo deve ter pelo menos 2 caracteres.")
      .max(60, "O nome do dispositivo deve ter no máximo 60 caracteres.")
      .optional(),
    enabled: z.boolean().optional(),
  })
  .refine(
    (data) => data.deviceName !== undefined || data.enabled !== undefined,
    { message: "Informe o novo nome ou status do dispositivo." }
  );

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireStaff(request);
    if (auth.response) {
      return auth.response;
    }

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = updateDeviceSchema.safeParse(body);

    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || "Dados inválidos.";
      return NextResponse.json(
        { success: false, error: firstError },
        { status: 400 }
      );
    }

    const existing = await prisma.pushSubscription.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Dispositivo não encontrado." },
        { status: 404 }
      );
    }

    const isAdmin = isAdminRole(auth.user!.role);
    if (!isAdmin && existing.userId !== auth.user!.userId) {
      return NextResponse.json(
        { success: false, error: "Sem permissão para editar este dispositivo." },
        { status: 403 }
      );
    }

    const updated = await prisma.pushSubscription.update({
      where: { id },
      data: {
        ...(parsed.data.deviceName !== undefined
          ? { deviceName: parsed.data.deviceName }
          : {}),
        ...(parsed.data.enabled !== undefined
          ? { enabled: parsed.data.enabled }
          : {}),
      },
      select: {
        id: true,
        deviceName: true,
        userAgent: true,
        enabled: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("[PATCH /api/push/devices/[id]] Erro:", error);
    return NextResponse.json(
      { success: false, error: "Erro ao atualizar dispositivo." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireStaff(request);
    if (auth.response) {
      return auth.response;
    }

    const { id } = await params;

    const existing = await prisma.pushSubscription.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Dispositivo não encontrado." },
        { status: 404 }
      );
    }

    const isAdmin = isAdminRole(auth.user!.role);
    if (!isAdmin && existing.userId !== auth.user!.userId) {
      return NextResponse.json(
        { success: false, error: "Sem permissão para excluir este dispositivo." },
        { status: 403 }
      );
    }

    await prisma.pushSubscription.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Dispositivo excluído com sucesso.",
    });
  } catch (error) {
    console.error("[DELETE /api/push/devices/[id]] Erro:", error);
    return NextResponse.json(
      { success: false, error: "Erro ao excluir dispositivo." },
      { status: 500 }
    );
  }
}
