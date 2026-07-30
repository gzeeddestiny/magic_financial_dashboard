import { getServerSession, type NextAuthOptions } from "next-auth";
import Google from "next-auth/providers/google";
import { canSignIn } from "@/lib/readiness";
import type { Session } from "next-auth";
import { accountingRoleForEmail } from "@/lib/accounting";

export const authOptions: NextAuthOptions = {
  providers: [Google({ clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! })],
  pages: { signIn: "/login" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google" || !profile?.email) return false;
      return canSignIn(profile.email);
    },
  },
};

export async function requireUser(): Promise<Session> {
  if (process.env.NODE_ENV === "development") {
    return { user: { email: "local-dev@localhost" }, expires: "" } satisfies Session;
  }
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase();
  if (!session || !canSignIn(email)) {
    throw new Error("Unauthorized");
  }
  return session;
}

export async function requireAccountingViewer() {
  const session = await requireUser();
  const email = session.user?.email?.toLowerCase() || "";
  const role = accountingRoleForEmail(email);
  if (!role) throw new Error("Forbidden: ต้องเป็น Finance หรือสำนักงานบัญชี");
  return { session, email, role };
}

export async function requireFinance() {
  const viewer = await requireAccountingViewer();
  if (viewer.role !== "finance") throw new Error("Forbidden: เฉพาะ Finance เท่านั้น");
  return viewer;
}
