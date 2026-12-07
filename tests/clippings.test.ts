import { beforeAll, expect, it } from "vitest";
import { deleteClipping, listClippings, storeClipping } from "@/lib/dal/clippings";
import { NotFoundError, ValidationError } from "@/lib/dal/errors";
import { makeUser, migrateTestDb, uid } from "./helpers";

beforeAll(migrateTestDb);

it("keeps clippings private and distinguishes retries from conflicting submissions", async () => {
  const author = await makeUser("journal");
  const reader = await makeUser("reader");
  const id = uid();
  const entry = { body: "雨过山青。", source: "" };
  await storeClipping(author.id, id, entry, false);
  await storeClipping(author.id, id, entry, false);
  await expect(storeClipping(reader.id, id, entry, false)).rejects.toThrow(
    ValidationError,
  );
  await expect(
    storeClipping(author.id, id, { ...entry, body: "别的句子" }, false),
  ).rejects.toThrow(ValidationError);
  await expect(storeClipping(reader.id, id, entry, true)).rejects.toThrow(
    NotFoundError,
  );
  expect(await listClippings(reader.id, 1)).toHaveLength(0);
  const saved = await listClippings(author.id, 1);
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ id, ...entry });
  await expect(deleteClipping(reader.id, id)).rejects.toThrow(NotFoundError);
  expect(await listClippings(author.id, 1)).toHaveLength(1);
  await deleteClipping(author.id, id);
  expect(await listClippings(author.id, 1)).toHaveLength(0);
});
