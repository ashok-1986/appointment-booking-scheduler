import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isEmailAllowed } from "@/lib/allowed-users";

export async function getSessionUser(reqHeaders?: Headers) {
  try {
    const h = reqHeaders || (await headers());
    const session = await auth.api.getSession({
      headers: h,
    });
    const sessionUser = session?.user ?? null;
    // Open sign-up must never mean open data: only allowlisted emails get in.
    if (sessionUser && !isEmailAllowed(sessionUser.email)) return null;
    return sessionUser;
  } catch (err) {
    console.error("getSessionUser error:", err);
    return null;
  }
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/sign-in");
  }
  return user;
}