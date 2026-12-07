"use server";
import {
  catalogue,
  removeEntry,
  type DeskFilter,
  type DeleteTarget,
} from "@/lib/dal/admin";
export async function findEntries(input: DeskFilter) {
  return catalogue(input);
}
export async function deleteEntry(input: DeleteTarget) {
  return removeEntry(input);
}
