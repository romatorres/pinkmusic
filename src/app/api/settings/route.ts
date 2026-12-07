import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/auth";
import {
  ALLOWED_SETTING_KEYS,
  SETTING_KEYS,
  type SettingKey,
} from "@/lib/settings";

// GET /api/settings — retorna as configurações gerais do sistema
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireStaff(request);
    if (authResult.response) return authResult.response;

    const settings = await prisma.systemSetting.findMany({
      where: { key: { in: [...ALLOWED_SETTING_KEYS] } },
    });

    const result: Record<string, string> = {};
    for (const s of settings) {
      result[s.key] = s.value;
    }

    // Defaults caso ainda não existam no banco
    if (result[SETTING_KEYS.PIX_DISCOUNT_PERCENT] === undefined) {
      result[SETTING_KEYS.PIX_DISCOUNT_PERCENT] = "5";
    }
    if (result[SETTING_KEYS.LOCAL_SALES_ENABLED] === undefined) {
      result[SETTING_KEYS.LOCAL_SALES_ENABLED] = "true";
    }
    if (result[SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE] === undefined) {
      result[SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE] = "";
    }

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("[GET /api/settings]", error);
    return NextResponse.json({ success: false, error: "Erro ao buscar configurações." }, { status: 500 });
  }
}

// PUT /api/settings — salva uma ou mais configurações gerais
export async function PUT(request: NextRequest) {
  try {
    const authResult = await requireStaff(request);
    if (authResult.response) return authResult.response;

    const body: Partial<Record<SettingKey, unknown>> = await request.json();

    const updates: Promise<unknown>[] = [];

    for (const key of ALLOWED_SETTING_KEYS) {
      if (key in body) {
        const rawValue = body[key];
        let value = rawValue === null || rawValue === undefined ? "" : String(rawValue);

        // Validação específica por chave
        if (key === SETTING_KEYS.PIX_DISCOUNT_PERCENT) {
          const num = parseFloat(value);
          if (isNaN(num) || num < 0 || num > 100) {
            return NextResponse.json(
              { success: false, error: "Desconto PIX deve ser entre 0 e 100." },
              { status: 400 }
            );
          }
          value = String(num);
        }

        if (key === SETTING_KEYS.LOCAL_SALES_ENABLED) {
          if (value !== "true" && value !== "false") {
            return NextResponse.json(
              { success: false, error: "Status de vendas locais deve ser 'true' ou 'false'." },
              { status: 400 }
            );
          }
        }

        if (key === SETTING_KEYS.LOCAL_SALES_PAUSE_MESSAGE) {
          value = value.trim();
          if (value.length > 300) {
            return NextResponse.json(
              { success: false, error: "A mensagem de pausa deve ter no máximo 300 caracteres." },
              { status: 400 }
            );
          }
        }

        updates.push(
          prisma.systemSetting.upsert({
            where: { key },
            update: { value },
            create: { key, value },
          })
        );
      }
    }

    if (updates.length === 0) {
      return NextResponse.json({ success: false, error: "Nenhuma chave válida enviada." }, { status: 400 });
    }

    await Promise.all(updates);

    return NextResponse.json({ success: true, message: "Configurações salvas com sucesso." });
  } catch (error) {
    console.error("[PUT /api/settings]", error);
    return NextResponse.json({ success: false, error: "Erro ao salvar configurações." }, { status: 500 });
  }
}

export async function HEAD() {
  return NextResponse.json({});
}
