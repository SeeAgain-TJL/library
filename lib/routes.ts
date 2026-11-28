export const bookPath = (username: string, slug: string) =>
  `/u/${encodeURIComponent(username)}/books/${encodeURIComponent(slug)}`;
export const editPath = (id: string) => `/library/books/${id}/edit`;
export const editNotePath = (id: string, noteId: string) =>
  `/library/books/${id}/notes/${noteId}/edit`;
