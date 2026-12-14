import { betterAuth } from "better-auth";
import { organization } from "better-auth/plugins";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getEnv } from "@researchlab/config";
import { db, organization as organizationTable, member } from "@researchlab/database";

/**
 * Better Auth instance (email+password, organization plugin).
 * Tables are defined in @researchlab/database schema (Better Auth defaults).
 */
export const auth = betterAuth({
  baseURL: getEnv().BETTER_AUTH_URL,
  secret: getEnv().BETTER_AUTH_SECRET,
  trustedOrigins: (getEnv().BETTER_AUTH_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  databaseHooks: {
    user: {
      create: {
        // Auto-provision a personal organization (owner membership) so
        // API sign-ups always satisfy organization-scoped guards.
        after: async (user) => {
          try {
            const orgId = crypto.randomUUID();
            const slug = `org-${user.id.slice(0, 8)}-${crypto.randomUUID().slice(0, 6)}`;
            await db.insert(organizationTable).values({
              id: orgId,
              name: `${(user.name || "Personal").trim() || "Personal"}'s Organization`,
              slug,
            });
            await db.insert(member).values({
              id: crypto.randomUUID(),
              organizationId: orgId,
              userId: user.id,
              role: "owner",
            });
          } catch (err) {
            console.error("Failed to auto-provision organization for new user:", err);
          }
        },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  plugins: [
    organization({
      // MVP: single-owner organization per user; SaaS invites come later (M11)
    }),
  ],
});

export type Session = {
  user: { id: string; name: string; email: string; emailVerified: boolean; image?: string | null };
  session: { id: string; userId: string; expiresAt: Date; token: string };
};
