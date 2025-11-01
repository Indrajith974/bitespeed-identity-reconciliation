import { Prisma, LinkPrecedence, type Contact } from "@prisma/client";
import { prisma } from "./prisma";

export type IdentifyInput = {
  email?: string | null;
  phoneNumber?: string | null;
};

export type IdentifyResponse = {
  contact: {
    primaryContatctId: number;
    emails: string[];
    phoneNumbers: string[];
    secondaryContactIds: number[];
  };
};

function normalize(input?: string | null): string | null {
  if (!input) return null;
  const s = String(input).trim();
  return s.length ? s : null;
}

export async function identify(input: IdentifyInput): Promise<IdentifyResponse> {
  const email = normalize(input.email);
  const phone = normalize(input.phoneNumber);

  if (!email && !phone) {
    throw new Error("Either email or phoneNumber must be provided");
  }

  return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    // Fetch all contacts that match either email or phone
    const matched = await tx.contact.findMany({
      where: {
        OR: [
          email ? { email } : undefined,
          phone ? { phoneNumber: phone } : undefined,
        ].filter(Boolean) as Prisma.ContactWhereInput[],
      },
      orderBy: { createdAt: "asc" },
    });

    // If none found, create a new primary
    if (matched.length === 0) {
      const created = await tx.contact.create({
        data: {
          email: email ?? null,
          phoneNumber: phone ?? null,
          linkPrecedence: LinkPrecedence.primary,
        },
      });
      return formatResponse(created, [], []);
    }

    // Build the full connected component by traversing via linkedId relations
    // First collect all ids to explore: all matched ids and their possible primaries/secondaries
    const toVisit = new Set<number>();
    matched.forEach((c: Contact) => toVisit.add(c.id));

    const visited = new Set<number>();
    const cluster = new Map<number, Contact>();

    async function load(id: number) {
      if (visited.has(id)) return;
      visited.add(id);
      const node = await tx.contact.findUnique({ where: { id } });
      if (!node) return;
      cluster.set(id, node);
      // visit linked primary if any
      if (node.linkedId) toVisit.add(node.linkedId);
      // visit secondaries of this node
      const seconds = await tx.contact.findMany({ where: { linkedId: node.id } });
      seconds.forEach((s: Contact) => toVisit.add(s.id));
    }

    // Expand cluster
    for (const id of Array.from(toVisit)) {
      await load(id);
      // keep expanding until stable
      for (const nid of Array.from(toVisit)) {
        if (!visited.has(nid)) await load(nid);
      }
    }

    const contacts: Contact[] = Array.from(cluster.values());

    // Determine the primary (oldest createdAt). If multiple primaries exist, demote newer ones.
    const primaries = contacts.filter((c: Contact) => c.linkPrecedence === "primary");
    let primary = primaries.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];

    // If any contact is not ultimately linked to primary, fix links
    const updates: Promise<unknown>[] = [];
    for (const c of contacts) {
      if (c.id === primary.id) continue;
      if (c.linkPrecedence !== "secondary" || c.linkedId !== primary.id) {
        // Demote and link to primary
        if (c.linkPrecedence !== "secondary" || c.linkedId !== primary.id) {
          updates.push(
            tx.contact.update({
              where: { id: c.id },
              data: { linkPrecedence: LinkPrecedence.secondary, linkedId: primary.id },
            })
          );
        }
      }
    }
    if (updates.length) await Promise.all(updates);

    // After normalization, refresh list
    const unified = await tx.contact.findMany({
      where: {
        OR: contacts.map((c: Contact) => ({ id: c.id })),
      },
      orderBy: { createdAt: "asc" },
    });

    primary = unified.find((c: Contact) => c.id === primary.id)!;

    // If incoming contains new info not present in cluster, create a secondary
    const knownEmails = new Set(unified.map((c: Contact) => c.email).filter(Boolean) as string[]);
    const knownPhones = new Set(unified.map((c: Contact) => c.phoneNumber).filter(Boolean) as string[]);

    let createdSecondary: typeof primary | null = null;
    if ((email && !knownEmails.has(email)) || (phone && !knownPhones.has(phone))) {
      createdSecondary = await tx.contact.create({
        data: {
          email: email ?? null,
          phoneNumber: phone ?? null,
          linkPrecedence: LinkPrecedence.secondary,
          linkedId: primary.id,
        },
      });
    }

    const finalList = createdSecondary ? [...unified, createdSecondary] : unified;

    return formatResponse(primary, finalList.filter((c: Contact) => c.id !== primary.id), finalList);
  });
}

function formatResponse(
  primary: { id: number; email: string | null; phoneNumber: string | null },
  secondaries: Array<{ id: number; email: string | null; phoneNumber: string | null }>,
  all: Array<{ id: number; email: string | null; phoneNumber: string | null }>
) {
  const unique = <T>(arr: T[]) => Array.from(new Set(arr));
  const emails = unique(
    [primary.email, ...secondaries.map((s) => s.email)].filter(Boolean) as string[]
  );
  const phones = unique(
    [primary.phoneNumber, ...secondaries.map((s) => s.phoneNumber)].filter(Boolean) as string[]
  );
  const secondaryIds = secondaries.map((s) => s.id);

  return {
    contact: {
      primaryContatctId: primary.id,
      emails,
      phoneNumbers: phones,
      secondaryContactIds: secondaryIds,
    },
  };
}
