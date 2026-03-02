import { PrismaClient, Contact, LinkPrecedence } from "@prisma/client";

const prisma = new PrismaClient();

// ── Response shape ────────────────────────────────────────────────────────────
interface IdentifyResponse {
  contact: {
    primaryContatctId: number; // intentional typo matching the spec
    emails: string[];
    phoneNumbers: string[];
    secondaryContactIds: number[];
  };
}

// ── Main service function ─────────────────────────────────────────────────────
export const identifyService = async (
  email?: string,
  phoneNumber?: string
): Promise<IdentifyResponse> => {
  // ── Step 1: Find all contacts directly matching email OR phoneNumber ────────
  const matchingContacts = await prisma.contact.findMany({
    where: {
      deletedAt: null,
      OR: buildOrFilter(email, phoneNumber),
    },
    orderBy: { createdAt: "asc" },
  });

  // ── Step 2: No matches → brand-new customer ─────────────────────────────────
  if (matchingContacts.length === 0) {
    const newContact = await prisma.contact.create({
      data: {
        email: email ?? null,
        phoneNumber: phoneNumber ?? null,
        linkPrecedence: LinkPrecedence.primary,
        linkedId: null,
      },
    });

    return buildResponse(newContact, []);
  }

  // ── Step 3: Resolve all ancestor primaries from the matched contacts ─────────
  // A matched contact can itself be primary, or it can be secondary (with linkedId
  // pointing to its primary). Collect every unique primary ID.
  const primaryIdSet = new Set<number>();

  for (const contact of matchingContacts) {
    if (contact.linkPrecedence === LinkPrecedence.primary) {
      primaryIdSet.add(contact.id);
    } else if (contact.linkedId !== null) {
      primaryIdSet.add(contact.linkedId);
    }
  }

  // ── Step 4: Fetch every contact that belongs to any of these clusters ────────
  const allClusterContacts = await prisma.contact.findMany({
    where: {
      deletedAt: null,
      OR: [
        { id: { in: Array.from(primaryIdSet) } },
        { linkedId: { in: Array.from(primaryIdSet) } },
      ],
    },
    orderBy: { createdAt: "asc" },
  });

  // ── Step 5: Determine the single true primary (oldest by createdAt) ──────────
  const primaries = allClusterContacts
    .filter((c) => c.linkPrecedence === LinkPrecedence.primary)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  const truePrimary = primaries[0];

  // ── Step 6: Consolidate — demote any extra primaries to secondary ────────────
  //            and re-parent all of their secondary children.
  if (primaries.length > 1) {
    const demoteIds = primaries.slice(1).map((p) => p.id);

    for (const demoteId of demoteIds) {
      // Demote the extra primary itself
      await prisma.contact.update({
        where: { id: demoteId },
        data: {
          linkPrecedence: LinkPrecedence.secondary,
          linkedId: truePrimary.id,
          updatedAt: new Date(),
        },
      });

      // Re-parent all secondaries that were pointing to this demoted primary
      await prisma.contact.updateMany({
        where: {
          linkedId: demoteId,
          deletedAt: null,
        },
        data: {
          linkedId: truePrimary.id,
          updatedAt: new Date(),
        },
      });
    }
  }

  // ── Step 7: Re-fetch the now-consolidated cluster ────────────────────────────
  const consolidatedContacts = await prisma.contact.findMany({
    where: {
      deletedAt: null,
      OR: [{ id: truePrimary.id }, { linkedId: truePrimary.id }],
    },
    orderBy: { createdAt: "asc" },
  });

  // ── Step 8: Check whether the incoming request carries any new information ───
  const existingEmails = new Set(
    consolidatedContacts.map((c) => c.email).filter(Boolean)
  );
  const existingPhones = new Set(
    consolidatedContacts.map((c) => c.phoneNumber).filter(Boolean)
  );

  const emailIsNew = !!email && !existingEmails.has(email);
  const phoneIsNew = !!phoneNumber && !existingPhones.has(phoneNumber);

  if (emailIsNew || phoneIsNew) {
    // Create a new secondary with the incoming (potentially mixed) info
    const newSecondary = await prisma.contact.create({
      data: {
        email: email ?? null,
        phoneNumber: phoneNumber ?? null,
        linkedId: truePrimary.id,
        linkPrecedence: LinkPrecedence.secondary,
      },
    });
    consolidatedContacts.push(newSecondary);
  }

  // ── Step 9: Build and return the response ────────────────────────────────────
  const secondaries = consolidatedContacts.filter(
    (c) => c.id !== truePrimary.id
  );

  return buildResponse(truePrimary, secondaries);
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Builds the Prisma OR filter from the optional email and phoneNumber inputs.
 */
function buildOrFilter(
  email?: string,
  phoneNumber?: string
): Array<{ email: string } | { phoneNumber: string }> {
  const filters: Array<{ email: string } | { phoneNumber: string }> = [];
  if (email) filters.push({ email });
  if (phoneNumber) filters.push({ phoneNumber });
  return filters;
}

/**
 * Assembles the final /identify response payload.
 * The primary contact's email / phone appear first in the arrays; duplicates
 * are removed while preserving order.
 */
function buildResponse(
  primary: Contact,
  secondaries: Contact[]
): IdentifyResponse {
  const allContacts = [primary, ...secondaries];

  const emails = dedupe(
    allContacts.map((c) => c.email).filter((e): e is string => e !== null)
  );

  const phoneNumbers = dedupe(
    allContacts
      .map((c) => c.phoneNumber)
      .filter((p): p is string => p !== null)
  );

  return {
    contact: {
      primaryContatctId: primary.id,
      emails,
      phoneNumbers,
      secondaryContactIds: secondaries.map((c) => c.id),
    },
  };
}

/**
 * Removes duplicates while preserving insertion order.
 */
function dedupe<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}
