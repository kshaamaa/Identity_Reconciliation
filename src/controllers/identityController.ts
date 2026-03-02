import { Request, Response } from "express";
import { identifyService } from "../services/identityService";

export const identifyContact = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { email, phoneNumber } = req.body as {
      email?: string | null;
      phoneNumber?: string | number | null;
    };

    // Normalise phoneNumber to string (spec allows both string and number)
    const normalizedPhone =
      phoneNumber !== undefined && phoneNumber !== null
        ? String(phoneNumber)
        : undefined;

    const normalizedEmail =
      email !== undefined && email !== null ? email : undefined;

    // At least one of email or phoneNumber must be present
    if (!normalizedEmail && !normalizedPhone) {
      res
        .status(400)
        .json({ error: "At least one of email or phoneNumber is required." });
      return;
    }

    const result = await identifyService(normalizedEmail, normalizedPhone);
    res.status(200).json(result);
  } catch (error) {
    console.error("Error in /identify:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
