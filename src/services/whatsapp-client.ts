import axios from "axios";
import { logger } from "@/logger.js";
import { config } from "@/config.js";

export const sendWhatsApp = async (
  phone: string,
  message: string,
  templateId?: string
): Promise<boolean> => {
  if (!config.convertway.apiKey || !phone) return false;

  try {
    await axios.post(
      `${config.convertway.apiUrl}/messages`,
      {
        to: phone,
        type: "template",
        templateId: templateId ?? config.convertway.alertTemplateId,
        parameters: [{ type: "text", text: message }],
      },
      {
        headers: {
          Authorization: `Bearer ${config.convertway.apiKey}`,
          "Content-Type": "application/json",
        },
      }
    );
    return true;
  } catch (err) {
    logger.error(`WhatsApp send failed to ${phone}: ${err}`);
    return false;
  }
};

export const sendAlertToFinance = async (
  alertType: string,
  message: string
): Promise<boolean> => {
  const phone = config.financeTeamPhone;
  if (!phone) {
    logger.warn("FINANCE_TEAM_PHONE not set — skipping WhatsApp alert");
    return false;
  }
  return sendWhatsApp(phone, `[${alertType}] ${message}`);
};
