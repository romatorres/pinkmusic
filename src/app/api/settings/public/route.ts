import { NextResponse } from "next/server";
import { DEFAULT_STORE_SETTINGS, getStoreSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

// GET /api/settings/public — retorna configurações públicas visíveis no frontend da loja
export async function GET() {
  try {
    const settings = await getStoreSettings();

    return NextResponse.json(
      {
        success: true,
        data: settings,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/settings/public]", error);
    return NextResponse.json(
      {
        success: true,
        data: DEFAULT_STORE_SETTINGS, // fallback seguro
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  }
}
