import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { user } from "@/lib/db/schema/auth";

export type PublicProfile = {
  id: string;
  username: string;
  name: string;
  image: string | null;
  bio: string;
  createdAt: Date;
};

/** The signed-in user's own record (email is only ever returned to its owner). */
export type AccountUser = PublicProfile & { email: string };

const publicColumns = {
  id: user.id,
  username: user.username,
  name: user.name,
  image: user.image,
  bio: user.bio,
  createdAt: user.createdAt,
};

export async function getAccountUserById(
  id: string,
): Promise<AccountUser | undefined> {
  const [row] = await db
    .select({ ...publicColumns, email: user.email })
    .from(user)
    .where(eq(user.id, id))
    .limit(1);
  return row;
}

export async function getPublicProfile(
  username: string,
): Promise<PublicProfile | undefined> {
  const [row] = await db
    .select(publicColumns)
    .from(user)
    .where(eq(user.username, username.toLowerCase()))
    .limit(1);
  return row;
}

export async function updateProfile(
  actorId: string,
  input: { name: string; bio: string },
): Promise<void> {
  await db
    .update(user)
    .set({ name: input.name, bio: input.bio, updatedAt: new Date() })
    .where(eq(user.id, actorId));
}

export async function setUserImage(
  actorId: string,
  imageUrl: string | null,
): Promise<void> {
  await db
    .update(user)
    .set({ image: imageUrl, updatedAt: new Date() })
    .where(eq(user.id, actorId));
}
