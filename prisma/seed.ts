import { PrismaClient, LinkPrecedence } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱  Seeding database with demo data from the problem statement...\n");

  // ── Wipe existing data for a clean slate ────────────────────────────────────
  await prisma.contact.deleteMany();
  // Reset the auto-increment sequence so IDs start at 1
  await prisma.$executeRawUnsafe(
    `ALTER SEQUENCE "Contact_id_seq" RESTART WITH 1;`
  );

  // ────────────────────────────────────────────────────────────────────────────
  // SCENARIO A — Basic primary + secondary (spec example pages 3-5)
  //
  //   Contact 1 (primary)  : lorraine@hillvalley.edu  / 123456
  //   Contact 23 (secondary): mcfly@hillvalley.edu     / 123456  linked→1
  //
  // We can't force id=23 with autoincrement, so we insert them in order and
  // the test-result section below shows the expected response shape.
  // ────────────────────────────────────────────────────────────────────────────
  const lorraine = await prisma.contact.create({
    data: {
      email: "lorraine@hillvalley.edu",
      phoneNumber: "123456",
      linkPrecedence: LinkPrecedence.primary,
      createdAt: new Date("2023-04-01T00:00:00.374Z"),
      updatedAt: new Date("2023-04-01T00:00:00.374Z"),
    },
  });

  const mcfly = await prisma.contact.create({
    data: {
      email: "mcfly@hillvalley.edu",
      phoneNumber: "123456",
      linkedId: lorraine.id,
      linkPrecedence: LinkPrecedence.secondary,
      createdAt: new Date("2023-04-20T05:30:00.110Z"),
      updatedAt: new Date("2023-04-20T05:30:00.110Z"),
    },
  });

  console.log("Scenario A — lorraine cluster:");
  console.log(`  primary  #${lorraine.id}: ${lorraine.email} / ${lorraine.phoneNumber}`);
  console.log(`  secondary#${mcfly.id}:  ${mcfly.email} / ${mcfly.phoneNumber}\n`);

  // ────────────────────────────────────────────────────────────────────────────
  // SCENARIO B — Two independent primaries that will be merged when bridged
  //              (spec example pages 8-9)
  //
  //   Contact 11 (primary): george@hillvalley.edu    / 919191
  //   Contact 27 (primary): biffsucks@hillvalley.edu / 717171
  //
  //  After a POST {"email":"george@hillvalley.edu","phoneNumber":"717171"}
  //  → george stays primary, biff is demoted to secondary linked → george
  // ────────────────────────────────────────────────────────────────────────────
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

  console.log("Scenario B — two independent primaries (not yet merged):");
  console.log(`  primary #${george.id}: ${george.email} / ${george.phoneNumber}`);
  console.log(`  primary #${biff.id}: ${biff.email} / ${biff.phoneNumber}\n`);

  // ────────────────────────────────────────────────────────────────────────────
  // Print the test curl commands
  // ────────────────────────────────────────────────────────────────────────────
  const port = process.env.PORT || 3000;
  const base = `http://localhost:${port}/identify`;

  console.log("═══════════════════════════════════════════════════════════");
  console.log("  Ready-to-run curl test commands");
  console.log("═══════════════════════════════════════════════════════════\n");

  console.log("── Scenario A tests (lorraine / mcfly / 123456) ──────────\n");

  console.log("# Returns lorraine as primary, mcfly as secondary:");
  console.log(`curl -s -X POST ${base} \\`);
  console.log(`  -H 'Content-Type: application/json' \\`);
  console.log(`  -d '{"email":"mcfly@hillvalley.edu","phoneNumber":"123456"}' | python3 -m json.tool\n`);

  console.log("# Phone only — same consolidated response:");
  console.log(`curl -s -X POST ${base} \\`);
  console.log(`  -H 'Content-Type: application/json' \\`);
  console.log(`  -d '{"email":null,"phoneNumber":"123456"}' | python3 -m json.tool\n`);

  console.log("# lorraine email only:");
  console.log(`curl -s -X POST ${base} \\`);
  console.log(`  -H 'Content-Type: application/json' \\`);
  console.log(`  -d '{"email":"lorraine@hillvalley.edu","phoneNumber":null}' | python3 -m json.tool\n`);

  console.log("── Scenario B test (bridge george + biff) ────────────────\n");

  console.log("# Before: george and biff are separate primaries");
  console.log(`curl -s -X POST ${base} \\`);
  console.log(`  -H 'Content-Type: application/json' \\`);
  console.log(`  -d '{"email":"george@hillvalley.edu","phoneNumber":"919191"}' | python3 -m json.tool\n`);

  console.log(`curl -s -X POST ${base} \\`);
  console.log(`  -H 'Content-Type: application/json' \\`);
  console.log(`  -d '{"email":"biffsucks@hillvalley.edu","phoneNumber":"717171"}' | python3 -m json.tool\n`);

  console.log("# Bridge request — george (older) becomes the single primary, biff demoted:");
  console.log(`curl -s -X POST ${base} \\`);
  console.log(`  -H 'Content-Type: application/json' \\`);
  console.log(`  -d '{"email":"george@hillvalley.edu","phoneNumber":"717171"}' | python3 -m json.tool\n`);

  console.log("── Brand-new customer test ───────────────────────────────\n");

  console.log("# New email+phone never seen before → creates fresh primary:");
  console.log(`curl -s -X POST ${base} \\`);
  console.log(`  -H 'Content-Type: application/json' \\`);
  console.log(`  -d '{"email":"doc@hillvalley.edu","phoneNumber":"000000"}' | python3 -m json.tool\n`);

  console.log("✅  Seed complete!\n");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
