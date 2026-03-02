import { PrismaClient } from "@prisma/client";
import { LinkPrecedence } from "@prisma/client";

const prisma = new PrismaClient();

/** GET /contacts — returns every non-deleted contact in ascending id order */
export const getAllContacts = async (_req: any, res: any): Promise<void> => {
  try {
    const contacts = await prisma.contact.findMany({
      where: { deletedAt: null },
      orderBy: { id: "asc" },
    });
    res.status(200).json({ contacts });
  } catch (error) {
    console.error("Error in GET /contacts:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

/** POST /contacts/clear — hard deletes all contacts */
export const clearContacts = async (_req: any, res: any): Promise<void> => {
  try {
    const { count } = await prisma.contact.deleteMany();
    await prisma.$executeRawUnsafe(
      `ALTER SEQUENCE "Contact_id_seq" RESTART WITH 1;`
    );
    res.status(200).json({ message: `Deleted ${count} contact(s)`, count });
  } catch (error) {
    console.error("Error in POST /contacts/clear:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

/** POST /seed — wipes and re-seeds the database with spec demo data */
export const seedDatabase = async (_req: any, res: any): Promise<void> => {
  try {
    await prisma.contact.deleteMany();
    await prisma.$executeRawUnsafe(
      `ALTER SEQUENCE "Contact_id_seq" RESTART WITH 1;`
    );

    const lorraine = await prisma.contact.create({
      data: {
        email: "lorraine@hillvalley.edu",
        phoneNumber: "123456",
        linkPrecedence: LinkPrecedence.primary,
        createdAt: new Date("2023-04-01T00:00:00.374Z"),
        updatedAt: new Date("2023-04-01T00:00:00.374Z"),
      },
    });

    await prisma.contact.create({
      data: {
        email: "mcfly@hillvalley.edu",
        phoneNumber: "123456",
        linkedId: lorraine.id,
        linkPrecedence: LinkPrecedence.secondary,
        createdAt: new Date("2023-04-20T05:30:00.110Z"),
        updatedAt: new Date("2023-04-20T05:30:00.110Z"),
      },
    });

    const george = await prisma.contact.create({
      data: {
        email: "george@hillvalley.edu",
        phoneNumber: "919191",
        linkPrecedence: LinkPrecedence.primary,
        createdAt: new Date("2023-04-11T00:00:00.374Z"),
        updatedAt: new Date("2023-04-11T00:00:00.374Z"),
      },
    });

    const biff = await prisma.contact.create({
      data: {
        email: "biffsucks@hillvalley.edu",
        phoneNumber: "717171",
        linkPrecedence: LinkPrecedence.primary,
        createdAt: new Date("2023-04-21T05:30:00.110Z"),
        updatedAt: new Date("2023-04-21T05:30:00.110Z"),
      },
    });

    res.status(200).json({
      message: "Database seeded with spec demo data",
      seeded: [
        { id: lorraine.id, role: "primary", email: "lorraine@hillvalley.edu", phone: "123456" },
        { id: lorraine.id + 1, role: "secondary → lorraine", email: "mcfly@hillvalley.edu", phone: "123456" },
        { id: george.id, role: "primary", email: "george@hillvalley.edu", phone: "919191" },
        { id: biff.id, role: "primary", email: "biffsucks@hillvalley.edu", phone: "717171" },
      ],
    });
  } catch (error) {
    console.error("Error in POST /seed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
