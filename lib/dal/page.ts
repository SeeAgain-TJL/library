import "server-only";
import { notFound } from "next/navigation";
import { NotFoundError } from "./errors";
export async function or404<T>(load: Promise<T>) {
  try {
    return await load;
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
}
