"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Crown,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Unplug,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { ApiError } from "@/lib/api-client";
import {
  whatsappChannelsApi,
  type OfficialWhatsAppVendor,
  type WhatsAppChannelsOverviewResponse,
} from "@/lib/whatsapp-channels-api";

const inputClass =
  "h-10 w-full rounded-xl border border-border-subtle bg-canvas/50 px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/25";

export function WhatsAppChannelsSplitPanel({
  overview,
  connectingEvolution,
  disconnectingEvolution,
  onConnectEvolution,
  onDisconnectEvolution,
  onSavedOfficial,
}: {
  overview: WhatsAppChannelsOverviewResponse | null;
  connectingEvolution: boolean;
  disconnectingEvolution: boolean;
  onConnectEvolution: () => void;
  onDisconnectEvolution: () => void;
  onSavedOfficial: () => void;
}) {
  const [vendor, setVendor] = useState<OfficialWhatsAppVendor>(
    overview?.official.vendor ?? "DATAFY",
  );
  const [apiToken, setApiToken] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState(
    overview?.official.phoneNumberId ?? "",
  );
  const [setAsActiveReception, setSetAsActiveReception] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testPassed, setTestPassed] = useState(false);
  const [saving, setSaving] = useState(false);

  const evoStatus = overview?.evolution.status ?? "DISCONNECTED";
  const evoConnected = evoStatus === "CONNECTED";
  const evoExpired = evoStatus === "QRCODE_PENDING";

  const officialConnected = overview?.official.status === "CONNECTED";
  const canUseOfficial = overview?.canUseOfficialApi ?? false;
  const webhookUrl = overview?.webhookUrl ?? "";

  async function handleCopyWebhook() {
    if (!webhookUrl) return;
    try {
      await navigator.clipboard.writeText(webhookUrl);
      toast.success("Webhook URL copiada!");
    } catch {
      toast.error("Não foi possível copiar a Webhook URL.");
    }
  }

  async function handleTestOfficial() {
    if (!apiToken.trim() || !phoneNumberId.trim()) {
      toast.error("Informe o API Token e o Phone Number ID antes de testar.");
      return;
    }
    setTesting(true);
    setTestPassed(false);
    try {
      const res = await whatsappChannelsApi.testOfficialChannel({
        vendor,
        apiToken: apiToken.trim(),
        phoneNumberId: phoneNumberId.trim(),
      });
      setTestPassed(res.ok);
      toast.success(res.message);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Falha ao testar conexão com a API Oficial.",
      );
    } finally {
      setTesting(false);
    }
  }

  async function handleSaveOfficial(event: React.FormEvent) {
    event.preventDefault();
    if (!apiToken.trim() || !phoneNumberId.trim()) {
      toast.error("Preencha o API Token e o Phone Number ID.");
      return;
    }
    setSaving(true);
    try {
      await whatsappChannelsApi.saveOfficialChannel({
        vendor,
        apiToken: apiToken.trim(),
        phoneNumberId: phoneNumberId.trim(),
        setAsActiveReception,
      });
      toast.success(
        "API Oficial conectada! Canal receptivo único atualizado com sucesso.",
      );
      setApiToken("");
      onSavedOfficial();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Não foi possível salvar a configuração da API Oficial.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Banner de Regra de Canal Ativo Único */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-subtle/40 px-4 py-3 text-xs text-ink-secondary">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 shrink-0 text-accent" />
          <span>
            <strong className="text-ink">Regra de Canal Ativo Único:</strong>{" "}
            apenas um motor responde mensagens receptivas por vez, evitando
            respostas duplicadas. Motor receptivo atual:{" "}
            <strong className="text-ink">
              {overview?.activeReceptionProvider === "META_OFFICIAL"
                ? "API Oficial da Meta"
                : overview?.activeReceptionProvider === "EVOLUTION"
                  ? "Evolution API"
                  : "Nenhum conectado"}
            </strong>
            .
          </span>
        </div>
      </div>

      {/* Dois Módulos Lado a Lado */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* CARD ESQUERDO — API Não Oficial (Evolution API) */}
        <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-ink">
                  API Não Oficial (Evolution API)
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Conexão rápida via QR Code / Código de pareamento
                </p>
              </div>
              <StatusBadge
                tone={
                  evoConnected ? "success" : evoExpired ? "warning" : "neutral"
                }
                label={
                  evoConnected
                    ? "Conectado"
                    : evoExpired
                      ? "QR Expirado"
                      : "Desconectado"
                }
              />
            </div>

            {/* Recursos liberados */}
            <div className="space-y-2 rounded-xl border border-border-subtle bg-canvas/40 p-3.5 text-xs">
              <p className="font-semibold text-ink">Recursos liberados:</p>
              <ul className="space-y-1.5 text-ink-secondary">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
                  Atendimento receptivo 24/7 com Recepcionista IA
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
                  Lembretes automáticos (24h / 2h) e pesquisa pós-atendimento (+10 min)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
                  Inbox interna e envios individuais manuais (máx. 20/h e 80/dia)
                </li>
              </ul>
            </div>

            {/* Box de Aviso de Risco */}
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1">
                <p className="font-semibold">Aviso de Risco (Protocolo WhatsApp Web)</p>
                <p className="leading-relaxed">
                  Por utilizar protocolo não oficial,{" "}
                  <strong>disparos em massa e campanhas em lote são bloqueados</strong>{" "}
                  para proteger o seu número contra banimento, e não há suporte a
                  botões interativos nativos da Meta.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            {evoConnected ? (
              <Button
                type="button"
                variant="outline"
                disabled={disconnectingEvolution}
                onClick={onDisconnectEvolution}
                className="min-h-10 rounded-xl border-rose-500/30 text-xs font-semibold text-rose-600 hover:bg-rose-500/10 cursor-pointer"
              >
                {disconnectingEvolution ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Unplug className="size-4" />
                )}
                Desconectar Evolution
              </Button>
            ) : (
              <Button
                type="button"
                disabled={connectingEvolution}
                onClick={onConnectEvolution}
                className="min-h-10 flex-1 rounded-xl bg-accent text-xs font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
              >
                {connectingEvolution ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <QrCode className="size-4" />
                )}
                Conectar via QR Code / Código
              </Button>
            )}
          </div>
        </section>

        {/* CARD DIREITO — API Oficial da Meta (Datafy / YCloud) */}
        <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-accent/35 bg-surface p-5 shadow-xs">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-2.5 py-0.5 text-[11px] font-semibold text-accent mb-1.5">
                  <Sparkles className="size-3" />
                  Estabilidade Máxima • Recomendado para Escala
                </div>
                <h2 className="text-base font-bold text-ink">
                  API Oficial da Meta (Datafy / YCloud)
                </h2>
              </div>
              <StatusBadge
                tone={officialConnected ? "success" : "neutral"}
                label={officialConnected ? "Conectada" : "Não configurada"}
              />
            </div>

            {/* Vantagens destacadas */}
            <div className="space-y-1.5 rounded-xl border border-border-subtle bg-canvas/40 p-3.5 text-xs text-ink-secondary">
              <p className="font-semibold text-ink">Vantagens oficiais:</p>
              <p className="flex items-center gap-2">
                <Zap className="size-3.5 shrink-0 text-accent" />
                Zero risco de banimento por protocolo e alta disponibilidade
              </p>
              <p className="flex items-center gap-2">
                <Zap className="size-3.5 shrink-0 text-accent" />
                Templates aprovados pela Meta + campanhas e reativações em lote
              </p>
            </div>

            {!canUseOfficial ? (
              <div className="space-y-3 rounded-xl border border-accent/30 bg-accent-soft/30 p-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <Crown className="mt-0.5 size-4 shrink-0 text-accent" />
                  <p className="text-ink">
                    Seu plano atual (<strong>Starter</strong>) inclui apenas a
                    Evolution API. Faça upgrade para <strong>Pro</strong> ou{" "}
                    <strong>Scale</strong> para liberar a API Oficial (Datafy /
                    YCloud) e campanhas em lote.
                  </p>
                </div>
                <Link
                  href="/configuracoes/meu-plano"
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors"
                >
                  <Crown className="size-4" />
                  Fazer Upgrade para Liberar API Oficial
                </Link>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSaveOfficial(e)} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-ink">
                      Provedor
                    </label>
                    <select
                      value={vendor}
                      onChange={(e) => {
                        setVendor(e.target.value as OfficialWhatsAppVendor);
                        setTestPassed(false);
                      }}
                      className={inputClass}
                    >
                      <option value="DATAFY">Datafy</option>
                      <option value="YCLOUD">YCloud</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-ink">
                      Phone Number ID
                    </label>
                    <input
                      type="text"
                      value={phoneNumberId}
                      onChange={(e) => {
                        setPhoneNumberId(e.target.value);
                        setTestPassed(false);
                      }}
                      placeholder="Ex.: 109876543210987"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink">
                    API Token (criptografado em repouso)
                  </label>
                  <input
                    type="password"
                    value={apiToken}
                    onChange={(e) => {
                      setApiToken(e.target.value);
                      setTestPassed(false);
                    }}
                    placeholder={
                      overview?.official.hasToken
                        ? "•••••••••••••••• (informe para substituir)"
                        : "Cole seu API Token Datafy ou YCloud"
                    }
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink">
                    Webhook URL
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={webhookUrl}
                      className={`${inputClass} font-mono text-xs text-ink-secondary`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleCopyWebhook()}
                      className="min-h-10 shrink-0 rounded-xl px-3 text-xs cursor-pointer"
                    >
                      <Copy className="size-3.5" />
                      Copiar
                    </Button>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={setAsActiveReception}
                    onChange={(e) => setSetAsActiveReception(e.target.checked)}
                    className="size-4 accent-accent"
                  />
                  Definir como canal receptivo único (pausa respostas da Evolution)
                </label>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={testing || saving}
                    onClick={() => void handleTestOfficial()}
                    className="min-h-10 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {testing ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="size-3.5" />
                    )}
                    Testar Conexão
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving || !apiToken.trim() || !phoneNumberId.trim()}
                    className="min-h-10 flex-1 rounded-xl bg-accent text-xs font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
                  >
                    {saving && <Loader2 className="size-3.5 animate-spin" />}
                    {testPassed ? "Salvar Conexão Validada" : "Salvar API Oficial"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
