export interface ParsedUserAgent {
  os: string;
  browser: string;
  isMobile: boolean;
  label: string;
}

const GENERIC_PLATFORM_NAME_REGEX =
  /^(win32|win64|macintel|macppc|mac68k|linux\s+\S+|iphone|ipad|ipod|android|aparelho|dispositivo)(\s*\((desktop|celular)\))?$/i;

/**
 * Extrai SO, navegador e tipo de aparelho de forma amigável a partir do User-Agent.
 */
export function parseUserAgentSummary(userAgent?: string | null): ParsedUserAgent {
  const ua = userAgent || "";
  const lower = ua.toLowerCase();

  let os = "Dispositivo";
  let isMobile = false;

  if (lower.includes("iphone")) {
    os = "iPhone";
    isMobile = true;
  } else if (lower.includes("ipad")) {
    os = "iPad";
    isMobile = true;
  } else if (lower.includes("android")) {
    os = "Android";
    isMobile = true;
  } else if (lower.includes("windows")) {
    os = "Windows";
  } else if (lower.includes("macintosh") || lower.includes("mac os")) {
    os = "Mac";
  } else if (lower.includes("linux")) {
    os = "Linux";
  }

  let browser = "";
  if (/edg(a|ios)?\//i.test(ua)) {
    browser = "Edge";
  } else if (/opr\/|opera/i.test(ua)) {
    browser = "Opera";
  } else if (/samsungbrowser/i.test(ua)) {
    browser = "Samsung Internet";
  } else if (/firefox|fxios/i.test(ua)) {
    browser = "Firefox";
  } else if (/chrome|crios/i.test(ua)) {
    browser = "Chrome";
  } else if (/safari/i.test(ua)) {
    browser = "Safari";
  }

  const label = browser ? `${os} · ${browser}` : os;

  return { os, browser, isMobile: isMobile || lower.includes("mobile"), label };
}

/**
 * Identifica nomes genéricos antigos como "Win32 (Desktop)" para exibir
 * um rótulo amigável automaticamente até que o usuário defina um apelido.
 */
export function isGenericDeviceName(deviceName?: string | null): boolean {
  const trimmed = deviceName?.trim();
  if (!trimmed) return true;
  return GENERIC_PLATFORM_NAME_REGEX.test(trimmed);
}

/**
 * Resolve o melhor nome de exibição para um dispositivo cadastrado.
 */
export function getDisplayDeviceName(
  deviceName?: string | null,
  userAgent?: string | null
): string {
  if (deviceName && !isGenericDeviceName(deviceName)) {
    return deviceName.trim();
  }
  return parseUserAgentSummary(userAgent).label;
}
