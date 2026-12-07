import type { WhatsAppProvider, WhatsAppSendInput, WhatsAppSendResult } from "./types";

export type MetaCloudConfig = {
  phoneNumberId: string;
  accessToken: string;
  apiVersion?: string; // default v21.0
};

/**
 * WhatsApp Cloud API (Meta) provider.
 * Sends a free-form text message (works only within an open service window) or
 * can be extended to send templates for business-initiated reminders.
 *
 * NOTE: For business-initiated reminders outside the 24h window, you MUST use an
 * approved template message. This MVP uses text for the dry-run/dev path and
 * exposes sendTemplate() for production use.
 */
export class MetaCloudWhatsAppProvider implements WhatsAppProvider {
  readonly name = "meta-cloud";
  private readonly phoneNumberId: string;
  private readonly accessToken: string;
  private readonly apiVersion: string;

  constructor(config: MetaCloudConfig) {
    this.phoneNumberId = config.phoneNumberId;
    this.accessToken = config.accessToken;
    this.apiVersion = config.apiVersion ?? "v21.0";
  }

  private get endpoint() {
    return `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;
  }

  async sendText(input: WhatsAppSendInput): Promise<WhatsAppSendResult> {
    return this.post({
      messaging_product: "whatsapp",
      to: input.to.replace(/^\+/, ""),
      type: "text",
      text: { body: input.body, preview_url: false },
    });
  }

  /**
   * Send an approved utility template (recommended for reminders).
   * `templateName` must be approved in Meta Business Manager.
   * `bodyParams` are the ordered {{1}}, {{2}}... parameters.
   */
  async sendTemplate(input: {
    to: string;
    templateName: string;
    languageCode?: string;
    bodyParams: string[];
  }): Promise<WhatsAppSendResult> {
    return this.post({
      messaging_product: "whatsapp",
      to: input.to.replace(/^\+/, ""),
      type: "template",
      template: {
        name: input.templateName,
        language: { code: input.languageCode ?? "es" },
        components: [
          {
            type: "body",
            parameters: input.bodyParams.map((text) => ({ type: "text", text })),
          },
        ],
      },
    });
  }

  private async post(payload: unknown): Promise<WhatsAppSendResult> {
    try {
      const res = await fetch(this.endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      const raw: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          (raw as { error?: { message?: string } } | null)?.error?.message ||
          `Meta API error (${res.status})`;
        return { ok: false, provider: this.name, error: msg, raw };
      }
      const providerMessageId = (raw as { messages?: Array<{ id?: string }> } | null)?.messages?.[0]?.id;
      return { ok: true, provider: this.name, providerMessageId, raw };
    } catch (err) {
      return {
        ok: false,
        provider: this.name,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}