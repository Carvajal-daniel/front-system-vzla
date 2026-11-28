"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { loyaltyApi, type LoyaltyRewardDTO } from "@/lib/loyalty-api";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface LoyaltyProgram {
  id: string;
  companyId: string;
  name: string;
  pointsRequired: number;
  rewardDescription: string;
  validityDays: number;
  autoPointOnCompletion: boolean;
  active: boolean;
}

export interface LoyaltyHistoryItem {
  id: string;
  date: string;
  action: "EARNED" | "REDEEMED" | "ADJUSTED";
  amount: number;
  reward?: string;
  note?: string;
}

export interface ClientLoyaltyRecord {
  clientId: string;
  points: number;
  totalEarned: number;
  totalRedeemed: number;
  history: LoyaltyHistoryItem[];
}

export interface RedemptionItem {
  id: string;
  clientId: string;
  clientName?: string;
  date: string;
  reward: string;
  pointsDeducted: number;
  status?: string;
}

export type RedeemModalMode =
  | "DEFAULT_REWARD"
  | "DISCOUNT_PERCENT"
  | "DISCOUNT_FIXED"
  | "PROFILE_CREDIT";

function getProgramStorageKey(companyId: string): string {
  return `atelier_loyalty_program_${companyId}`;
}

function getClientsStorageKey(companyId: string): string {
  return `atelier_loyalty_clients_${companyId}`;
}

function getDefaultProgram(companyId: string): LoyaltyProgram {
  return {
    id: `loyalty_${companyId}`,
    companyId,
    name: "Cartela Fidelidade VIP",
    pointsRequired: 10,
    rewardDescription: "Corte de Cabelo ou Hidratação Grátis",
    validityDays: 180,
    autoPointOnCompletion: true,
    active: true,
  };
}

function describeProgramReward(
  rewardType: string,
  rewardValue: number,
  fallback: string,
): string {
  if (rewardType === "DISCOUNT_PERCENT" && rewardValue > 0) {
    return `${rewardValue}% de Desconto`;
  }
  if (rewardType === "DISCOUNT_FIXED" && rewardValue > 0) {
    return `R$ ${(rewardValue / 100).toFixed(2).replace(".", ",")} de Desconto`;
  }
  if (rewardType === "FREE_PRODUCT") {
    return "Produto Grátis";
  }
  return fallback;
}

export function useLoyalty(companyId: string) {
  const [program, setProgram] = useState<LoyaltyProgram>(() =>
    getDefaultProgram(companyId),
  );
  const [records, setRecords] = useState<Record<string, ClientLoyaltyRecord>>({});
  const [apiRewards, setApiRewards] = useState<LoyaltyRewardDTO[]>([]);

  // Carrega dados reais do PostgreSQL (/v1/loyalty/overview) com fallback para cache local.
  const syncFromBackend = useCallback(
    async (signal?: AbortSignal) => {
      if (!companyId) return;
      try {
        const overview = await loyaltyApi.getOverview(signal);
        if (signal?.aborted) return;

        setProgram((prev) => {
          const next: LoyaltyProgram = {
            id: overview.program.id,
            companyId: overview.program.companyId,
            name: overview.program.name || prev.name,
            pointsRequired: overview.program.pointsTarget || 10,
            rewardDescription: describeProgramReward(
              overview.program.rewardType,
              overview.program.rewardValue,
              prev.rewardDescription,
            ),
            validityDays: overview.program.expirationDays ?? prev.validityDays,
            autoPointOnCompletion: overview.program.autoScoreOnComplete,
            active: overview.program.isActive,
          };
          if (typeof window !== "undefined") {
            localStorage.setItem(getProgramStorageKey(companyId), JSON.stringify(next));
          }
          return next;
        });

        setApiRewards(overview.rewards);

        setRecords((prev) => {
          const merged: Record<string, ClientLoyaltyRecord> = { ...prev };

          for (const bal of overview.balances) {
            const existing = merged[bal.clientId];
            const clientLedger = overview.ledger.filter(
              (l) => l.clientId === bal.clientId,
            );
            const redeemedCount = overview.rewards.filter(
              (r) =>
                r.clientId === bal.clientId &&
                (r.status === "REDEEMED" || r.status === "EARNED" || r.status === "RESERVED"),
            ).length;

            merged[bal.clientId] = {
              clientId: bal.clientId,
              points: bal.currentPoints,
              totalEarned: Math.max(
                existing?.totalEarned ?? 0,
                bal.currentPoints,
                clientLedger
                  .filter((l) => l.pointsDelta > 0)
                  .reduce((sum, l) => sum + l.pointsDelta, 0),
              ),
              totalRedeemed: Math.max(existing?.totalRedeemed ?? 0, redeemedCount),
              history: clientLedger.map((l) => ({
                id: l.id,
                date: l.createdAt,
                action:
                  l.type === "REDEEM"
                    ? "REDEEMED"
                    : l.type === "EARN"
                      ? "EARNED"
                      : "ADJUSTED",
                amount: l.pointsDelta,
                note: l.description,
                reward: l.type === "REDEEM" ? l.description : undefined,
              })),
            };
          }

          if (typeof window !== "undefined") {
            localStorage.setItem(getClientsStorageKey(companyId), JSON.stringify(merged));
          }
          return merged;
        });
      } catch {
        // Mantém estado local se o backend não responder.
      }
    },
    [companyId],
  );

  useEffect(() => {
    if (!companyId || typeof window === "undefined") return;

    try {
      const pRaw = localStorage.getItem(getProgramStorageKey(companyId));
      if (pRaw) {
        setProgram(JSON.parse(pRaw) as LoyaltyProgram);
      } else {
        setProgram(getDefaultProgram(companyId));
      }

      const cRaw = localStorage.getItem(getClientsStorageKey(companyId));
      if (cRaw) {
        setRecords(JSON.parse(cRaw) as Record<string, ClientLoyaltyRecord>);
      }
    } catch {
      // Ignora erro de parse do cache local
    }

    const controller = new AbortController();
    void syncFromBackend(controller.signal);
    return () => controller.abort();
  }, [companyId, syncFromBackend]);

  const updateProgram = useCallback(
    (patch: Partial<LoyaltyProgram>) => {
      setProgram((prev) => {
        const next = { ...prev, ...patch };
        if (typeof window !== "undefined" && companyId) {
          localStorage.setItem(getProgramStorageKey(companyId), JSON.stringify(next));
        }
        return next;
      });
    },
    [companyId],
  );

  const getClientLoyalty = useCallback(
    (clientId: string): ClientLoyaltyRecord => {
      return (
        records[clientId] || {
          clientId,
          points: 0,
          totalEarned: 0,
          totalRedeemed: 0,
          history: [],
        }
      );
    },
    [records],
  );

  // Adiciona pontos manualmente persistindo no PostgreSQL e disparando parabéns ao atingir a meta.
  const addPoints = useCallback(
    async (clientId: string, amount: number, note?: string) => {
      let targetReached = false;
      let whatsAppSent = false;

      if (UUID_REGEX.test(clientId) && amount > 0) {
        try {
          const res = await loyaltyApi.addManualPoints(clientId, {
            points: amount,
            note,
          });
          targetReached = res.targetReached;
          whatsAppSent = res.whatsAppSent;
        } catch {
          // Segue com atualização otimista local se falhar
        }
      }

      setRecords((prev) => {
        const current = prev[clientId] || {
          clientId,
          points: 0,
          totalEarned: 0,
          totalRedeemed: 0,
          history: [],
        };

        const newPoints = Math.max(0, current.points + amount);
        if (newPoints >= program.pointsRequired) {
          targetReached = true;
        }
        const historyItem: LoyaltyHistoryItem = {
          id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          date: new Date().toISOString(),
          action: amount >= 0 ? "EARNED" : "ADJUSTED",
          amount,
          note:
            note ||
            (amount >= 0 ? "+1 Ponto de Atendimento" : "Ajuste manual de pontos"),
        };

        const nextRecord: ClientLoyaltyRecord = {
          ...current,
          points: newPoints,
          totalEarned: amount > 0 ? current.totalEarned + amount : current.totalEarned,
          history: [historyItem, ...current.history],
        };

        const next = { ...prev, [clientId]: nextRecord };
        if (typeof window !== "undefined" && companyId) {
          localStorage.setItem(getClientsStorageKey(companyId), JSON.stringify(next));
        }
        return next;
      });

      return { targetReached, whatsAppSent };
    },
    [companyId, program.pointsRequired],
  );

  // Resgate de prêmio com opção de desconto (% ou R$), crédito no perfil e parabéns via WhatsApp interno.
  const redeemReward = useCallback(
    async (
      clientId: string,
      options?:
        | string
        | {
            mode: RedeemModalMode;
            discountValue?: number;
            customLabel?: string;
            sendWhatsApp?: boolean;
            customWhatsAppMessage?: string;
          },
    ) => {
      const normalizedOptions =
        typeof options === "string"
          ? { mode: "DEFAULT_REWARD" as const, customLabel: options, sendWhatsApp: true }
          : options ?? { mode: "DEFAULT_REWARD" as const, sendWhatsApp: true };

      let resolvedRewardText =
        normalizedOptions.customLabel || program.rewardDescription;
      let whatsAppSent = false;

      if (normalizedOptions.mode === "DISCOUNT_PERCENT") {
        resolvedRewardText =
          normalizedOptions.customLabel ||
          `Desconto Fidelidade (${normalizedOptions.discountValue ?? 20}% OFF)`;
      } else if (normalizedOptions.mode === "DISCOUNT_FIXED") {
        const val = Number(normalizedOptions.discountValue ?? 20);
        resolvedRewardText =
          normalizedOptions.customLabel ||
          `Desconto Fidelidade (R$ ${val.toFixed(2).replace(".", ",")})`;
      } else if (normalizedOptions.mode === "PROFILE_CREDIT") {
        resolvedRewardText =
          normalizedOptions.customLabel ||
          `Crédito no Perfil — ${program.rewardDescription}`;
      }

      if (UUID_REGEX.test(clientId)) {
        const res = await loyaltyApi.redeemClientPoints(clientId, normalizedOptions);
        resolvedRewardText = res.reward.rewardName;
        whatsAppSent = res.whatsAppSent;
        setApiRewards((prev) => [res.reward, ...prev]);
      }

      setRecords((prev) => {
        const current = prev[clientId];
        if (!current || current.points < program.pointsRequired) return prev;

        const newPoints = current.points - program.pointsRequired;
        const historyItem: LoyaltyHistoryItem = {
          id: `redeem_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          date: new Date().toISOString(),
          action: "REDEEMED",
          amount: -program.pointsRequired,
          reward: resolvedRewardText,
          note: `Resgate do prêmio: ${resolvedRewardText}`,
        };

        const nextRecord: ClientLoyaltyRecord = {
          ...current,
          points: newPoints,
          totalRedeemed: current.totalRedeemed + 1,
          history: [historyItem, ...current.history],
        };

        const next = { ...prev, [clientId]: nextRecord };
        if (typeof window !== "undefined" && companyId) {
          localStorage.setItem(getClientsStorageKey(companyId), JSON.stringify(next));
        }
        return next;
      });

      return { rewardName: resolvedRewardText, whatsAppSent };
    },
    [companyId, program.pointsRequired, program.rewardDescription],
  );

  // Reseta manualmente a pontuação do cliente para 0 / meta (com opção de registrar entrega de prêmio/desconto).
  const resetPoints = useCallback(
    async (
      clientId: string,
      options?: {
        recordRedemption?: boolean;
        mode?: RedeemModalMode;
        discountValue?: number;
        customLabel?: string;
        sendWhatsApp?: boolean;
      },
    ) => {
      let rewardName: string | null = null;
      let whatsAppSent = false;

      if (UUID_REGEX.test(clientId)) {
        const res = await loyaltyApi.resetClientPoints(clientId, options);
        if (res.reward) {
          rewardName = res.reward.rewardName;
          setApiRewards((prev) => [res.reward!, ...prev]);
        }
        whatsAppSent = res.whatsAppSent;
      }

      setRecords((prev) => {
        const current = prev[clientId] || {
          clientId,
          points: 0,
          totalEarned: 0,
          totalRedeemed: 0,
          history: [],
        };

        const historyItem: LoyaltyHistoryItem = {
          id: `reset_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          date: new Date().toISOString(),
          action: options?.recordRedemption ? "REDEEMED" : "ADJUSTED",
          amount: -current.points,
          reward: rewardName ?? (options?.recordRedemption ? program.rewardDescription : undefined),
          note: rewardName
            ? `Reset com entrega de prêmio: ${rewardName}`
            : "Reset manual de pontos para novo ciclo",
        };

        const nextRecord: ClientLoyaltyRecord = {
          ...current,
          points: 0,
          totalRedeemed: options?.recordRedemption
            ? current.totalRedeemed + 1
            : current.totalRedeemed,
          history: [historyItem, ...current.history],
        };

        const next = { ...prev, [clientId]: nextRecord };
        if (typeof window !== "undefined" && companyId) {
          localStorage.setItem(getClientsStorageKey(companyId), JSON.stringify(next));
        }
        return next;
      });

      return { rewardName, whatsAppSent };
    },
    [companyId, program.rewardDescription],
  );

  // Lista unificada de resgates (PostgreSQL + histórico local sem duplicar).
  const redemptions = useMemo<RedemptionItem[]>(() => {
    const byId = new Map<string, RedemptionItem>();

    for (const r of apiRewards) {
      byId.set(r.id, {
        id: r.id,
        clientId: r.clientId,
        clientName: r.clientName,
        date: r.createdAt,
        reward: r.rewardName,
        pointsDeducted: program.pointsRequired,
        status: r.status,
      });
    }

    for (const [cId, rec] of Object.entries(records)) {
      for (const h of rec.history) {
        if (h.action === "REDEEMED" && !byId.has(h.id)) {
          byId.set(h.id, {
            id: h.id,
            clientId: cId,
            date: h.date,
            reward: h.reward || program.rewardDescription,
            pointsDeducted: Math.abs(h.amount),
          });
        }
      }
    }

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  }, [apiRewards, records, program.pointsRequired, program.rewardDescription]);

  return {
    program,
    updateProgram,
    getClientLoyalty,
    addPoints,
    redeemReward,
    resetPoints,
    records,
    redemptions,
    syncFromBackend,
  };
}
