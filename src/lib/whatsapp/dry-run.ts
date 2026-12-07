import type { WhatsAppProvider, WhatsAppSendInput, WhatsAppSendResult } from "./types";

/**
 * Dry-run provider: does not call WhatsApp. Used for local testing and previews.
 * It logs the message and returns success with a fake provider id.
 */
export class DryRunWhatsAppProvider implements WhatsAppProvider {
  readonly name = "dry-run";

  async sendText(input: WhatsAppSendInput): Promise<WhatsAppSendResult> {
    const providerMessageId = `dryrun_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    console.log("[whatsapp:dry-run]", { to: input.to, body: input.body, providerMessageId });
    return { ok: true, provider: this.name, providerMessageId };
  }
}