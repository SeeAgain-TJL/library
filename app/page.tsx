import { listPublicBooks, listRecentPublicNotes } from "@/lib/dal";
import { shelfEntries } from "@/lib/dal/shelf";
import { NightHall } from "@/components/hall/NightHall";
import { buildExhibits } from "@/components/hall/exhibits";

export default async function Home() {
  const size = 24;
  const [books, recent] = await Promise.all([
    listPublicBooks(size, 0),
    listRecentPublicNotes(12),
  ]);
  const pageBooks = books.slice(0, size);
  const entries = shelfEntries(pageBooks.map((b) => b.id));

  return (
    <NightHall exhibits={buildExhibits(pageBooks, recent, entries)} />
  );
}
