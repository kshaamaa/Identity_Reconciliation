import { Router } from "express";
import { identifyContact } from "../controllers/identityController";
import { getAllContacts, clearContacts, seedDatabase } from "../controllers/adminController";

const router = Router();

/**
 * POST /identify
 * Identifies and consolidates a contact based on email and/or phone number.
 */
router.post("/identify", identifyContact);

/**
 * GET /identify
 * Helpful message — the endpoint only accepts POST.
 */
router.get("/identify", (_req, res) => {
  res.status(405).json({
    error: "Method Not Allowed",
    message:
      "This endpoint only accepts POST requests. Send a JSON body with { email, phoneNumber }.",
    example: {
      method: "POST",
      url: "/identify",
      headers: { "Content-Type": "application/json" },
      body: { email: "lorraine@hillvalley.edu", phoneNumber: "123456" },
    },
  });
});

/**
 * GET /contacts
 * Returns all contacts in the database (for the UI).
 */
router.get("/contacts", getAllContacts);

/**
 * POST /contacts/clear
 * Hard-deletes all contacts (used by the UI "Clear All" button).
 */
router.post("/contacts/clear", clearContacts);

/**
 * POST /seed
 * Wipes and re-seeds the database with spec demo data.
 */
router.post("/seed", seedDatabase);

export default router;
