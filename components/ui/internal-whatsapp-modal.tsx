"use client";

import { useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { AgendaDialog } from "@/components/ui/agenda-controls";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import {
  sendInternalWhatsApp,
  type InternalWhatsAppOrigin,
} from "@/lib/internal-whatsapp";

export interface InternalWhatsAppModalProps {
  open: boolean;
  title?: string;
  contactName: string;
  phone: string;
  initialMessage: string;
  originModule?: InternalWhatsAppOrigin;
  purpose?: "INDIVIDUAL" | "REMINDER" | "SURVEY" | "LOYALTY" | "AI_REPLY";
  defaultCountry?: "BR" | "VE";
  onClose: () => void;
  onSent?: () => void;
}

/**
 * Modal interno de disparo via WhatsApp conectado exclusivamente ao MessagingService
 * (POST /whatsapp/messages/dispatch), registrando automaticamente no Inbox interno.
 */
export function InternalWhatsAppModal({
  open,
  title = "Enviar mensagem via WhatsApp",
  contactName,
  phone,
  initialMessage,
  originModule = "CLIENTS",
  purpose = "INDIVIDUAL",
  defaultCountry = "BR",
  onClose,
  onSent,
}: InternalWhatsAppModalProps) {
  const [message, setMessage] = useState(initialMessage);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open) {
      setMessage(initialMessage);
    }
  }, [open, initialMessage]);

  if (!open) return null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (sending || !message.trim()) return;
    setSending(true);
    try {
      const ok = await sendInternalWhatsApp({
        to: phone,
        content: message.trim(),
        originModule,
        purpose,
        contactName,
        defaultCountry,
      });
      if (ok) {
        onSent?.();
        onClose();
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <AgendaDialog title={title} onClose={onClose} closeDisabled={sending}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#25D366]/15 text-[#25D366]">
            <WhatsAppIcon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{contactName}</p>
            <p className="truncate font-mono text-xs text-ink-muted">{phone}</p>
          </div>
        </div>

        <label className="block space-y-1.5 text-xs font-semibold text-ink-secondary">
          <span>Mensagem (editável antes do envio)</span>
          <textarea
            required
            rows={5}
            value={message}
            disabled={sending}
            onChange={(event) => setMessage(event.target.value)}
            className="w-full rounded-xl border border-border-subtle bg-canvas/40 p-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
            placeholder="Digite a mensagem que será enviada pelo WhatsApp interno..."
          />
        </label>

        <p className="text-[11px] text-ink-muted">
          O disparo é feito pelo canal interno de WhatsApp e fica registrado automaticamente no Inbox.
        </p>

        <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle pt-4">
          <Button type="button" variant="outline" disabled={sending} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={sending || !message.trim()}
            className="bg-[#25D366] text-white hover:bg-[#1fb858]"
          >
            {sending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
            {sending ? "Enviando..." : "Enviar pelo WhatsApp"}
          </Button>
        </div>
      </form>
    </AgendaDialog>
  );
}
