"use client";

import React, { useState } from "react";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Bell,
  BellOff,
  BellRing,
  Smartphone,
  Laptop,
  CheckCircle2,
  AlertTriangle,
  Info,
  Loader2,
  Send,
  Share,
  Pencil,
  Trash2,
  Check,
  X,
  Power,
  User as UserIcon,
} from "lucide-react";
import {
  getDisplayDeviceName,
  isGenericDeviceName,
  parseUserAgentSummary,
} from "@/lib/push-device";

export function PushNotificationSettings() {
  const {
    status,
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
  } = usePushNotifications();

  const [customAlias, setCustomAlias] = useState("");
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const currentDevice = devices.find((d) => d.isCurrent);
  const needsDeviceRegistration =
    status !== "granted" ||
    (Boolean(currentToken) && (!currentDevice || !currentDevice.enabled));

  const autoDetectedLabel =
    typeof navigator !== "undefined"
      ? parseUserAgentSummary(navigator.userAgent).label
      : "Este Aparelho";

  const handleActivate = async () => {
    await subscribe(customAlias);
    setCustomAlias("");
  };

  const handleStartEdit = (deviceId: string, currentDisplayName: string) => {
    setConfirmDeleteId(null);
    setEditingDeviceId(deviceId);
    setEditingName(currentDisplayName);
  };

  const handleSaveEdit = async (deviceId: string) => {
    const ok = await renameDevice(deviceId, editingName);
    if (ok) {
      setEditingDeviceId(null);
      setEditingName("");
    }
  };

  const handleConfirmDelete = async (deviceId: string) => {
    const ok = await deleteDevice(deviceId);
    if (ok) {
      setConfirmDeleteId(null);
    }
  };

  return (
    <Card className="border-border/80">
      <CardHeader className="pb-4 border-b border-border/40">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <BellRing className="h-5 w-5 text-pink-600 dark:text-pink-400" />
              Notificações de Vendas (Push)
            </CardTitle>
            <CardDescription>
              Receba alertas instantâneos no celular ou computador sempre que um novo
              pagamento for confirmado e gerencie todos os aparelhos da equipe.
            </CardDescription>
          </div>

          {/* Status Badge */}
          <div className="flex items-center gap-2 shrink-0">
            {loading ? (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Verificando suporte...
              </div>
            ) : status === "granted" && currentDevice?.enabled ? (
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Ativadas neste Aparelho
              </div>
            ) : status === "granted" ? (
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-full">
                <Bell className="h-3.5 w-3.5" />
                Aparelho Não Registrado
              </div>
            ) : status === "denied" ? (
              <div className="flex items-center gap-1.5 text-xs font-medium text-destructive bg-destructive/10 border border-destructive/20 px-3 py-1.5 rounded-full">
                <AlertTriangle className="h-3.5 w-3.5" />
                Bloqueadas no Navegador
              </div>
            ) : status === "ios_needs_pwa" ? (
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-full">
                <Info className="h-3.5 w-3.5" />
                Requer Instalação no iOS
              </div>
            ) : status === "unsupported" ? (
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground bg-muted px-3 py-1.5 rounded-full">
                <BellOff className="h-3.5 w-3.5" />
                Não Suportado
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground bg-muted px-3 py-1.5 rounded-full">
                <Bell className="h-3.5 w-3.5" />
                Desativadas
              </div>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {/* Orientações para iPhone */}
        {status === "ios_needs_pwa" && (
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-amber-700 dark:text-amber-400 text-sm space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <Share className="h-4 w-4" />
              Como ativar no iPhone (iOS 16.4 ou superior):
            </div>
            <ol className="list-decimal list-inside space-y-1 text-xs opacity-90 pl-1">
              <li>Abra este painel no <strong>Safari</strong> do iPhone.</li>
              <li>
                Toque no botão de <strong>Compartilhar</strong> (ícone de quadrado com seta para cima).
              </li>
              <li>
                Role para baixo e selecione <strong>&quot;Adicionar à Tela de Início&quot;</strong>.
              </li>
              <li>
                Abra o aplicativo Pink Music pelo ícone na Tela de Início e volte aqui para autorizar o push.
              </li>
            </ol>
          </div>
        )}

        {/* Orientações se estiver bloqueado */}
        {status === "denied" && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive text-sm flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium">As notificações estão bloqueadas neste navegador.</p>
              <p className="text-xs opacity-90">
                Para reativar, clique no ícone de cadeado ou configurações ao lado da barra de endereço do seu navegador, altere a permissão de Notificações para &quot;Permitir&quot; e recarregue a página.
              </p>
            </div>
          </div>
        )}

        {/* Ações principais */}
        {needsDeviceRegistration ? (
          <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4">
            <div className="space-y-1.5">
              <Label htmlFor="push-device-alias" className="text-xs font-semibold">
                Nome / Apelido deste aparelho (opcional)
              </Label>
              <Input
                id="push-device-alias"
                type="text"
                maxLength={60}
                value={customAlias}
                onChange={(e) => setCustomAlias(e.target.value)}
                placeholder={`Ex: Celular da Loja, Balcão 1 (padrão: ${autoDetectedLabel})`}
                disabled={actionLoading || loading || status === "unsupported"}
              />
              <p className="text-[11px] text-muted-foreground">
                Ajuda a identificar cada aparelho na lista caso você use mais de um celular ou computador.
              </p>
            </div>

            <Button
              onClick={handleActivate}
              disabled={actionLoading || loading || status === "unsupported"}
              className="bg-pink-600 hover:bg-pink-700 text-white font-medium shadow-sm transition-all"
            >
              {actionLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Ativando...
                </>
              ) : (
                <>
                  <BellRing className="mr-2 h-4 w-4" />
                  {status === "granted"
                    ? "Registrar / Reativar este Aparelho"
                    : "Ativar Notificações neste Aparelho"}
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={sendTest}
              disabled={actionLoading}
              variant="outline"
              className="border-pink-500/30 text-pink-600 dark:text-pink-400 hover:bg-pink-500/10 font-medium"
            >
              {actionLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Enviando...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Testar Notificação Agora
                </>
              )}
            </Button>

            <Button
              onClick={unsubscribe}
              disabled={actionLoading}
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
            >
              <BellOff className="mr-2 h-4 w-4" />
              Desativar neste Aparelho
            </Button>
          </div>
        )}

        {/* Lista de Dispositivos Cadastrados */}
        <div className="pt-4 border-t border-border/40 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-muted-foreground" />
              Dispositivos Cadastrados ({devices.length})
            </h3>
            {canManageAll && (
              <span className="text-[11px] text-muted-foreground">
                Visão de administrador (toda a equipe)
              </span>
            )}
          </div>

          {devicesLoading && devices.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground py-3">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Carregando dispositivos...
            </div>
          ) : devices.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2 italic">
              Nenhum aparelho cadastrado ainda. Clique no botão acima para registrar este dispositivo.
            </p>
          ) : (
            <div className="space-y-2.5">
              {devices.map((device) => {
                const uaInfo = parseUserAgentSummary(device.userAgent);
                const displayName = getDisplayDeviceName(device.deviceName, device.userAgent);
                const hasCustomName =
                  Boolean(device.deviceName) && !isGenericDeviceName(device.deviceName);
                const isEditing = editingDeviceId === device.id;
                const isConfirmingDelete = confirmDeleteId === device.id;
                const isBusy = busyDeviceId === device.id;
                const ownerLabel = device.user?.name || device.user?.email;

                return (
                  <div
                    key={device.id}
                    className={`rounded-xl border p-3.5 text-xs transition-colors ${
                      device.isCurrent
                        ? "border-pink-500/40 bg-pink-500/5"
                        : "border-border/60 bg-muted/20"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <div className="p-2 rounded-lg bg-muted text-foreground shrink-0">
                          {uaInfo.isMobile ? (
                            <Smartphone className="h-4 w-4" />
                          ) : (
                            <Laptop className="h-4 w-4" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                maxLength={60}
                                className="h-8 text-xs"
                                placeholder="Nome do dispositivo"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleSaveEdit(device.id);
                                  } else if (e.key === "Escape") {
                                    setEditingDeviceId(null);
                                  }
                                }}
                              />
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-emerald-600 hover:bg-emerald-500/10 shrink-0"
                                disabled={isBusy}
                                onClick={() => handleSaveEdit(device.id)}
                                title="Salvar nome"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground shrink-0"
                                disabled={isBusy}
                                onClick={() => setEditingDeviceId(null)}
                                title="Cancelar"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold text-foreground truncate">
                                {displayName}
                              </p>
                              {device.isCurrent && (
                                <Badge
                                  variant="secondary"
                                  className="bg-pink-500/15 text-pink-600 dark:text-pink-400 border border-pink-500/20 text-[10px] px-1.5 py-0"
                                >
                                  Este aparelho
                                </Badge>
                              )}
                              <Badge
                                variant="secondary"
                                className={`text-[10px] px-1.5 py-0 ${
                                  device.enabled
                                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {device.enabled ? "Ativo" : "Pausado"}
                              </Badge>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                            {hasCustomName && <span>{uaInfo.label}</span>}
                            {canManageAll && ownerLabel && (
                              <span className="inline-flex items-center gap-1">
                                <UserIcon className="h-3 w-3" />
                                {ownerLabel}
                              </span>
                            )}
                            <span>
                              Cadastrado em{" "}
                              {new Date(device.createdAt).toLocaleDateString("pt-BR")}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Ações por dispositivo */}
                      {!isEditing && (
                        <div className="flex items-center justify-end gap-1 shrink-0">
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1.5 bg-destructive/10 border border-destructive/20 rounded-lg px-2 py-1">
                              <span className="text-[11px] font-medium text-destructive">
                                Excluir?
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                className="h-6 px-2 text-[11px]"
                                disabled={isBusy}
                                onClick={() => handleConfirmDelete(device.id)}
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  "Sim"
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2 text-[11px]"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Não
                              </Button>
                            </div>
                          ) : (
                            <>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                disabled={isBusy}
                                onClick={() => handleStartEdit(device.id, displayName)}
                                title="Renomear dispositivo"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className={`h-8 w-8 ${
                                  device.enabled
                                    ? "text-emerald-600 hover:text-amber-600"
                                    : "text-muted-foreground hover:text-emerald-600"
                                }`}
                                disabled={isBusy}
                                onClick={() =>
                                  toggleDeviceEnabled(device.id, !device.enabled)
                                }
                                title={
                                  device.enabled
                                    ? "Pausar notificações neste dispositivo"
                                    : "Reativar notificações neste dispositivo"
                                }
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Power className="h-3.5 w-3.5" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                disabled={isBusy}
                                onClick={() => {
                                  setEditingDeviceId(null);
                                  setConfirmDeleteId(device.id);
                                }}
                                title="Excluir dispositivo"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
