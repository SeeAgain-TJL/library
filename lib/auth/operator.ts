import "server-only";
import { getCurrentUser } from "./session";

// Only the immutable ID provisioned on this server grants operator access.
export function isOperator(id: string) {
  return !!id && id === process.env.LIBRARY_ADMIN_ID;
}
export async function operatorAccess() {
  const viewer = await getCurrentUser();
  return viewer && isOperator(viewer.id) ? { id: viewer.id } : null;
}
