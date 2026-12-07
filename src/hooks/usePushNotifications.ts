"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  getExistingFCMToken,
  isPushNotificationSupported,
  requestFCMToken,
} from "@/lib/firebase/client";
import { parseUserAgentSummary } from "@/lib/push-device";

export type PushPermissionStatus =
  | "default"
  | "granted"
  | "denied"
  | "unsupported"
  | "ios_needs_pwa";

export interface PushDeviceUser {
  id: string;
  name: string | null;
  email: string;
  role: string;
}

export interface PushDevice {
  id: string;
  deviceName: string | null;
  userAgent: string | null;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  isCurrent?: boolean;
  user?: PushDeviceUser;
}

interface WindowWithMSStream extends Window {
  MSStream?: unknown;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export function usePushNotifications() {
  const [status, setStatus] = useState<PushPermissionStatus>("default");
  const [isSupported, setIsSupported] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [devicesLoading, setDevicesLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);
  const [currentToken, setCurrentToken] = useState<string | null>(null);
  const [devices, setDevices] = useState<PushDevice[]>([]);
  const [canManageAll, setCanManageAll] = useState<boolean>(false);

  // Detecta se é iOS e se não está no modo PWA standalone
  const checkIsIosNeedsPwa = useCallback(() => {
    if (typeof window === "undefined") return false;
    const win = window as WindowWithMSStream;
    const nav = window.navigator as NavigatorWithStandalone;
    const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !win.MSStream;
    const isStandalone =
      nav.standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches;

    return isIos && !isStandalone;
  }, []);

  const loadDevices = useCallback(
    async (tokenOverride?: string | null) => {
      setDevicesLoading(true);
      try {
        const tokenToSend = tokenOverride !== undefined ? tokenOverride : currentToken;
        const headers: Record<string, string> = {};
        if (tokenToSend) {
          headers["x-push-token"] = tokenToSend;
        }

        const res = await fetch("/api/push/devices", {
          headers,
          cache: "no-store",
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success) {
            setDevices(json.data || []);
            setCanManageAll(Boolean(json.canManageAll));
          }
        }
      } catch (err) {
        console.warn("Falha ao carregar dispositivos de push:", err);
      } finally {
        setDevicesLoading(false);
      }
    },
    [currentToken]
  );

  // Inicialização e checagem de suporte + token existente
  useEffect(() => {
    let isMounted = true;

    async function checkSupport() {
      if (checkIsIosNeedsPwa()) {
        if (isMounted) {
          setIsSupported(false);
          setStatus("ios_needs_pwa");
          setLoading(false);
          loadDevices(null);
        }
        return;
      }

      const supported = await isPushNotificationSupported();
      if (!isMounted) return;

      setIsSupported(supported);

      let existingToken: string | null = null;
      if (!supported) {
        setStatus("unsupported");
      } else if (typeof window !== "undefined" && "Notification" in window) {
        const perm = Notification.permission as PushPermissionStatus;
        setStatus(perm);
        if (perm === "granted") {
          existingToken = await getExistingFCMToken();
          if (isMounted && existingToken) {
            setCurrentToken(existingToken);
          }
        }
      }

      if (isMounted) {
        setLoading(false);
        loadDevices(existingToken);
      }
    }

    checkSupport();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkIsIosNeedsPwa]);

  // Ativar notificações neste dispositivo
  const subscribe = async (customDeviceName?: string) => {
    setActionLoading(true);
    try {
      if (checkIsIosNeedsPwa()) {
        toast.info("No iPhone, adicione este site à Tela de Início primeiro", {
          description:
            "Toque no ícone Compartilhar do Safari e escolha 'Adicionar à Tela de Início'.",
        });
        return;
      }

      const token = await requestFCMToken();
      if (!token) {
        throw new Error("Não foi possível gerar o token de notificação.");
      }

      setCurrentToken(token);

      const trimmedCustom = customDeviceName?.trim() || "";
      const autoLabel =
        typeof navigator !== "undefined"
          ? parseUserAgentSummary(navigator.userAgent).label
          : "Dispositivo";

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          deviceName: trimmedCustom || autoLabel,
          isCustomName: Boolean(trimmedCustom),
          userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao registrar token no servidor.");
      }

      setStatus("granted");
      toast.success("Notificações push ativadas com sucesso!", {
        description: "Você será avisado sempre que uma venda for confirmada.",
      });

      await loadDevices(token);
    } catch (err: unknown) {
      console.error("Erro ao ativar push:", err);
      const msg = err instanceof Error ? err.message : "Falha ao ativar notificações.";
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "denied"
      ) {
        setStatus("denied");
        toast.error("Notificações bloqueadas no navegador", {
          description:
            "Acesse as configurações do seu navegador para permitir as notificações.",
        });
      } else {
        toast.error(msg);
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Desativar notificações deste dispositivo
  const unsubscribe = async () => {
    setActionLoading(true);
    try {
      const tokenToDisable = currentToken || (await getExistingFCMToken());
      if (!tokenToDisable) {
        toast.error("Nenhum token ativo identificado nesta sessão para desativar.");
        return;
      }

      const res = await fetch("/api/push/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenToDisable }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao desativar notificações.");
      }

      toast.info("Notificações desativadas para este aparelho.");
      await loadDevices(tokenToDisable);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Falha ao desativar notificações.";
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Renomear dispositivo cadastrado
  const renameDevice = async (deviceId: string, deviceName: string): Promise<boolean> => {
    const trimmed = deviceName.trim();
    if (trimmed.length < 2) {
      toast.error("O nome do dispositivo deve ter pelo menos 2 caracteres.");
      return false;
    }

    setBusyDeviceId(deviceId);
    try {
      const res = await fetch(`/api/push/devices/${deviceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceName: trimmed }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao renomear dispositivo.");
      }

      setDevices((prev) =>
        prev.map((d) => (d.id === deviceId ? { ...d, deviceName: trimmed } : d))
      );
      toast.success("Nome do dispositivo atualizado!");
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao renomear dispositivo.";
      toast.error(msg);
      return false;
    } finally {
      setBusyDeviceId(null);
    }
  };

  // Ativar ou pausar um dispositivo específico
  const toggleDeviceEnabled = async (deviceId: string, enabled: boolean) => {
    setBusyDeviceId(deviceId);
    try {
      const res = await fetch(`/api/push/devices/${deviceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao atualizar status do dispositivo.");
      }

      setDevices((prev) =>
        prev.map((d) => (d.id === deviceId ? { ...d, enabled } : d))
      );
      toast.success(
        enabled ? "Dispositivo reativado para notificações." : "Dispositivo pausado."
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Erro ao atualizar status do dispositivo.";
      toast.error(msg);
    } finally {
      setBusyDeviceId(null);
    }
  };

  // Excluir dispositivo permanentemente
  const deleteDevice = async (deviceId: string): Promise<boolean> => {
    setBusyDeviceId(deviceId);
    try {
      const res = await fetch(`/api/push/devices/${deviceId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao excluir dispositivo.");
      }

      setDevices((prev) => prev.filter((d) => d.id !== deviceId));
      toast.success("Dispositivo excluído com sucesso.");
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao excluir dispositivo.";
      toast.error(msg);
      return false;
    } finally {
      setBusyDeviceId(null);
    }
  };

  // Disparar teste
  const sendTest = async () => {
    setActionLoading(true);
    try {
      const res = await fetch("/api/push/test", {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erro ao disparar teste.");
      }

      toast.success("Notificação de teste enviada!", {
        description: `Disparada para ${data.sentCount} aparelho(s) cadastrado(s).`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Falha ao enviar notificação de teste.";
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  return {
    status,
    isSupported,
    loading,
    devicesLoading,
    actionLoading,
    busyDeviceId,
    currentToken,
    devices,
    canManageAll,
    subscribe,
    unsubscribe,
    renameDevice,
    toggleDeviceEnabled,
    deleteDevice,
    sendTest,
    reloadDevices: loadDevices,
  };
}
