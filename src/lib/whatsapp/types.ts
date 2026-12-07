export type WhatsAppSendInput = {
  to: string; // E.164, e.g. +573182475146
  body: string;
};

export type WhatsAppSendResult = {
  ok: boolean;
  provider: string;
  providerMessageId?: string;
  error?: string;
  raw?: unknown;
};

export interface WhatsAppProvider {
  readonly name: string;
  sendText(input: WhatsAppSendInput): Promise<WhatsAppSendResult>;
}