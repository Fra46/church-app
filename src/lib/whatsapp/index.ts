import { DryRunWhatsAppProvider } from "./dry-run";
import { MetaCloudWhatsAppProvider } from "./meta-cloud";
import type { WhatsAppProvider } from "./types";

export type { WhatsAppProvider, WhatsAppSendInput, WhatsAppSendResult } from "./types";
export { DryRunWhatsAppProvider } from "./dry-run";
export { MetaCloudWhatsAppProvider } from "./meta-cloud";

export function getWhatsAppProvider(): WhatsAppProvider {
  const provider = (process.env.WHATSAPP_PROVIDER || "dry-run").toLowerCase();
  if (provider === "meta") {
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    if (!phoneNumberId || !accessToken) {
      throw new Error(
        "WHATSAPP_PROVIDER=meta requires WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN"
      );
    }
    return new MetaCloudWhatsAppProvider({
      phoneNumberId,
      accessToken,
      apiVersion: process.env.WHATSAPP_API_VERSION || "v21.0",
    });
  }
  return new DryRunWhatsAppProvider();
}