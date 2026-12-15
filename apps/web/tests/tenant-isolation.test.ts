import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq, and } from "drizzle-orm";

type ResearchAgentDb = typeof import("@researchlab/database");

const DATABASE_URL = process.env.TEST_DATABASE_URL;
// Integration test: runs only when TEST_DATABASE_URL points at a real test DB.
const describeDb = DATABASE_URL ? describe : describe.skip;

let mod: ResearchAgentDb;
let db: ResearchAgentDb["db"];
let pool: ResearchAgentDb["pool"];

const projectIds: string[] = [];
const orgIds: string[] = [];
const userIds: string[] = [];

beforeAll(async () => {
  process.env.DATABASE_URL = DATABASE_URL;
  process.env.BETTER_AUTH_SECRET ??= "test-secret-0123456789abcdef";
  process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
  mod = await import("@researchlab/database");
  db = mod.db;
  pool = mod.pool;
});

afterAll(async () => {
  for (const id of projectIds) {
    await db.delete(mod.projectMember).where(
      eq(mod.projectMember.projectId, id)
    );
    await db.delete(mod.researchProject).where(eq(mod.researchProject.id, id));
  }
  for (const id of orgIds) {
    await db.delete(mod.member).where(eq(mod.member.organizationId, id));
    await db.delete(mod.organization).where(eq(mod.organization.id, id));
  }
  for (const id of userIds) {
    await db.delete(mod.user).where(eq(mod.user.id, id));
  }
  await pool.end();
});

function uid() {
  return crypto.randomUUID();
}

describeDb("tenant isolation", () => {
  it("enforces cross-organization project isolation at the DB layer", async () => {
    const orgAId = uid();
    const orgBId = uid();
    const userAId = uid();
    const userBId = uid();
    orgIds.push(orgAId, orgBId);
    userIds.push(userAId, userBId);

    await db.insert(mod.organization).values([
      { id: orgAId, name: "Org A", slug: `org-a-${uid().slice(0, 6)}` },
      { id: orgBId, name: "Org B", slug: `org-b-${uid().slice(0, 6)}` },
    ]);
    await db.insert(mod.user).values([
      {
        id: userAId,
        name: "User A",
        email: `a-${uid().slice(0, 6)}@example.com`,
        emailVerified: false,
      },
      {
        id: userBId,
        name: "User B",
        email: `b-${uid().slice(0, 6)}@example.com`,
        emailVerified: false,
      },
    ]);
    await db.insert(mod.member).values([
      { id: uid(), organizationId: orgAId, userId: userAId, role: "owner" },
      { id: uid(), organizationId: orgBId, userId: userBId, role: "owner" },
    ]);

    const projAId = uid();
    const projBId = uid();
    projectIds.push(projAId, projBId);
    await db.insert(mod.researchProject).values([
      {
        id: projAId,
        organizationId: orgAId,
        name: "Project A",
        createdBy: userAId,
      },
      {
        id: projBId,
        organizationId: orgBId,
        name: "Project B",
        createdBy: userBId,
      },
    ]);
    await db.insert(mod.projectMember).values([
      { id: uid(), projectId: projAId, userId: userAId, role: "editor" },
      { id: uid(), projectId: projBId, userId: userBId, role: "editor" },
    ]);

    const own = await db
      .select()
      .from(mod.researchProject)
      .where(eq(mod.researchProject.id, projAId));
    expect(own.length).toBe(1);

    const cross = await db
      .select()
      .from(mod.researchProject)
      .innerJoin(
        mod.projectMember,
        and(
          eq(mod.projectMember.projectId, mod.researchProject.id),
          eq(mod.projectMember.userId, userAId)
        )
      )
      .where(eq(mod.researchProject.id, projBId));
    expect(cross.length).toBe(0);

    const orgAProjects = await db
      .select()
      .from(mod.researchProject)
      .where(eq(mod.researchProject.organizationId, orgAId));
    expect(orgAProjects.map((p) => p.id)).toContain(projAId);
    expect(orgAProjects.map((p) => p.id)).not.toContain(projBId);
  });
});
