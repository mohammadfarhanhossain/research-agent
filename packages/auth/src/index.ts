import { betterAuth } from "better-auth";
import { organization } from "better-auth/plugins";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { databaseUrl, getEnv } from "@researchlab/config";
import { db } from "@researchlab/database";

/**
 * Better Auth instance (email+password, organization plugin).
 * Tables are defined in @researchlab/database schema (Better Auth defaults).
 */
export const auth = betterAuth({
  baseURL: getEnv().BETTER_AUTH_URL,
  secret: getEnv().BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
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
