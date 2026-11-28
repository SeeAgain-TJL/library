"use server";
import { asActor } from "@/lib/actions/actor";
import { bookInputSchema, idSchema } from "@/lib/validation";
import { createBook, deleteBook, updateBook } from "@/lib/dal";
export async function storeBook(id: string | null, input: unknown) {
  return asActor(async (actor) => {
    const data = bookInputSchema.parse(input);
    const book =
      id === null
        ? await createBook(actor, data)
        : await updateBook(actor, idSchema.parse(id), data);
    return book.id;
  });
}
export async function removeBook(id: string) {
  return asActor((actor) => deleteBook(actor, idSchema.parse(id)));
}
