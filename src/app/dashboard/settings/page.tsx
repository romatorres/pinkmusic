"use client";

import React, { useState, useEffect } from "react";
import {
  Settings,
  Percent,
  Save,
  Loader2,
  Info,
  QrCode,
  CheckCircle2,
  Store,
  PauseCircle,
  PlayCircle,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  DEFAULT_LOCAL_SALES_PAUSE_MESSAGE,
  invalidateStoreSettingsCache,
} from "@/hooks/usePixDiscount";
import { PushNotificationSettings } from "@/components/notifications/PushNotificationSettings";

function formatPrice(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export default function SettingsPage() {
  const [pixDiscountPercent, setPixDiscountPercent] = useState<string>("5");
  const [localSalesEnabled, setLocalSalesEnabled] = useState<boolean>(true);
  const [localSalesPauseMessage, setLocalSalesPauseMessage] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingLocalSales, setTogglingLocalSales] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        const data = await res.json();
        if (data.success && data.data) {
          if (data.data.PIX_DISCOUNT_PERCENT !== undefined) {
            setPixDiscountPercent(data.data.PIX_DISCOUNT_PERCENT);
          }
          if (data.data.LOCAL_SALES_ENABLED !== undefined) {
            setLocalSalesEnabled(data.data.LOCAL_SALES_ENABLED !== "false");
          }
          if (data.data.LOCAL_SALES_PAUSE_MESSAGE !== undefined) {
            setLocalSalesPauseMessage(data.data.LOCAL_SALES_PAUSE_MESSAGE);
          }
        }
      } catch {
        toast.error("Erro ao carregar configurações.");
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleToggleLocalSales = async () => {
    const nextValue = !localSalesEnabled;
    setTogglingLocalSales(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          LOCAL_SALES_ENABLED: String(nextValue),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setLocalSalesEnabled(nextValue);
        invalidateStoreSettingsCache();
        toast.success(
          nextValue
            ? "Vendas locais e delivery ativados!"
            : "Vendas locais e delivery pausados! Somente Mercado Livre está ativo."
        );
      } else {
        toast.error(data.error || "Erro ao alterar status de vendas locais.");
      }
    } catch {
      toast.error("Erro de conexão ao alterar status.");
    } finally {
      setTogglingLocalSales(false);
    }
  };

  const handleSave = async () => {
    const num = parseFloat(pixDiscountPercent);
    if (isNaN(num) || num < 0 || num > 100) {
      toast.error("O desconto deve ser um número entre 0 e 100.");
      return;
    }

    if (localSalesPauseMessage.trim().length > 300) {
      toast.error("A mensagem de pausa deve ter no máximo 300 caracteres.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          PIX_DISCOUNT_PERCENT: String(num),
          LOCAL_SALES_ENABLED: String(localSalesEnabled),
          LOCAL_SALES_PAUSE_MESSAGE: localSalesPauseMessage.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        invalidateStoreSettingsCache();
        toast.success("Configurações salvas com sucesso!");
        setPixDiscountPercent(String(num));
        setLocalSalesPauseMessage(localSalesPauseMessage.trim());
      } else {
        toast.error(data.error || "Erro ao salvar.");
      }
    } catch {
      toast.error("Erro de conexão ao salvar configurações.");
    } finally {
      setSaving(false);
    }
  };

  const discountNum = parseFloat(pixDiscountPercent) || 0;
  const examplePrice = 1000;
  const exampleDiscount = examplePrice * (discountNum / 100);
  const exampleFinal = examplePrice - exampleDiscount;
  const previewPauseMsg =
    localSalesPauseMessage.trim() || DEFAULT_LOCAL_SALES_PAUSE_MESSAGE;

  return (
    <div className="space-y-6 max-w-2xl pt-2 md:pt-0">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Settings className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            Configurações Gerais
          </h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Parâmetros globais que afetam toda a operação da loja.
        </p>
      </div>

      <Separator />

      {/* Card Controle Global de Vendas Locais & Delivery */}
      <Card
        className={
          localSalesEnabled
            ? "border-border/80"
            : "border-amber-400/70 bg-amber-50/30 dark:bg-amber-950/10"
        }
      >
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Store className="h-5 w-5 text-primary" />
              Vendas Locais & Delivery
            </CardTitle>

            {!loading && (
              localSalesEnabled ? (
                <Badge className="bg-emerald-600 text-white gap-1.5 px-2.5 py-1">
                  <PlayCircle className="h-3.5 w-3.5" />
                  Ativo — Recebendo pedidos
                </Badge>
              ) : (
                <Badge className="bg-amber-600 text-white gap-1.5 px-2.5 py-1">
                  <PauseCircle className="h-3.5 w-3.5" />
                  Pausado — Somente Mercado Livre
                </Badge>
              )
            )}
          </div>
          <CardDescription>
            Controle globalmente o recebimento de pedidos locais (carrinho, PIX,
            retirada na loja e delivery por motoboy). Quando pausado, os clientes
            continuam comprando normalmente pelos links do Mercado Livre.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {loading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando...
            </div>
          ) : (
            <>
              {/* Toggle Switch */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-border/80 bg-card p-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    {localSalesEnabled
                      ? "Vendas locais habilitadas na loja"
                      : "Vendas locais pausadas na loja"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {localSalesEnabled
                      ? "Clientes podem adicionar ao carrinho e finalizar pedidos via PIX para retirada ou entrega."
                      : "Carrinho, checkout PIX, retirada e delivery estão bloqueados no site e na API."}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={localSalesEnabled}
                  aria-label="Alternar status das vendas locais"
                  disabled={togglingLocalSales}
                  onClick={handleToggleLocalSales}
                  className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60 ${
                    localSalesEnabled
                      ? "bg-emerald-600"
                      : "bg-amber-500"
                  }`}
                >
                  <span
                    className={`pointer-events-none flex h-5.5 w-5.5 items-center justify-center rounded-full bg-white shadow-sm transition-transform ${
                      localSalesEnabled ? "translate-x-6" : "translate-x-0.5"
                    }`}
                  >
                    {togglingLocalSales && (
                      <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                    )}
                  </span>
                </button>
              </div>

              {!localSalesEnabled && (
                <div className="rounded-xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">Modo de pausa ativo:</p>
                    <p>
                      Novos pedidos locais estão bloqueados. Pedidos já pagos ou em
                      preparo continuam normalmente na aba{" "}
                      <strong>Pedidos & Vendas</strong>.
                    </p>
                  </div>
                </div>
              )}

              {/* Mensagem personalizada quando pausado */}
              <div className="space-y-2">
                <Label htmlFor="pause-message" className="text-sm font-semibold">
                  Mensagem de aviso para os clientes (opcional)
                </Label>
                <Input
                  id="pause-message"
                  type="text"
                  maxLength={300}
                  value={localSalesPauseMessage}
                  onChange={(e) => setLocalSalesPauseMessage(e.target.value)}
                  placeholder={DEFAULT_LOCAL_SALES_PAUSE_MESSAGE}
                />
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    Exibida na loja e no checkout quando as vendas locais estiverem pausadas.
                  </span>
                  <span>{localSalesPauseMessage.length}/300</span>
                </div>
              </div>

              {/* Preview de como o aviso aparece na loja */}
              {!localSalesEnabled && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                    Preview — Aviso exibido ao cliente
                  </p>
                  <p className="text-xs text-amber-900 dark:text-amber-200">
                    {previewPauseMsg}
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Card PIX Discount */}
      <Card className="border-border/80">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <QrCode className="h-5 w-5 text-emerald-600" />
            Desconto para Pagamento via PIX
          </CardTitle>
          <CardDescription>
            Percentual de desconto aplicado automaticamente quando o cliente
            finaliza o pedido via PIX. Aplica-se a todos os produtos com venda
            local. Para desabilitar, defina como{" "}
            <code className="text-xs font-mono bg-muted px-1 rounded">0</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {loading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm py-4">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando...
            </div>
          ) : (
            <>
              {/* Input */}
              <div className="space-y-2">
                <Label htmlFor="pix-discount" className="text-sm font-semibold">
                  Percentual de Desconto PIX (%)
                </Label>
                <div className="relative max-w-[200px]">
                  <Input
                    id="pix-discount"
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={pixDiscountPercent}
                    onChange={(e) => setPixDiscountPercent(e.target.value)}
                    className="pr-8 font-semibold text-lg"
                    placeholder="5"
                  />
                  <Percent className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
                {discountNum > 0 ? (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Desconto PIX ativo: {discountNum}% de desconto à vista
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Info className="h-3.5 w-3.5" />
                    Desconto PIX desabilitado (0%)
                  </p>
                )}
              </div>

              {/* Preview */}
              {discountNum > 0 && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                    Preview — Como aparece para o cliente
                  </p>

                  <div className="space-y-1.5 text-sm">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span>Subtotal do carrinho</span>
                      <span>{formatPrice(examplePrice)}</span>
                    </div>
                    <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-medium">
                      <span className="flex items-center gap-1.5">
                        <QrCode className="h-3.5 w-3.5" />
                        Desconto PIX ({discountNum}%)
                      </span>
                      <span>- {formatPrice(exampleDiscount)}</span>
                    </div>
                    <Separator className="opacity-40" />
                    <div className="flex items-center justify-between font-bold text-base">
                      <span>Total no PIX</span>
                      <Badge className="bg-emerald-600 text-white text-sm px-3 py-0.5">
                        {formatPrice(exampleFinal)}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground">
                    * Preço de exemplo com produto de {formatPrice(examplePrice)}. O frete não recebe desconto.
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {!loading && (
        <div className="flex justify-end">
          <Button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saving ? "Salvando..." : "Salvar Configurações"}
          </Button>
        </div>
      )}

      <Separator />

      {/* Notificações Push para Vendas */}
      <PushNotificationSettings />
    </div>
  );
}
