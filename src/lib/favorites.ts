/**
 * お気に入りのID配列に対する純粋な操作。
 * localStorageの読み書き自体は useFavorites.ts（クライアント専用）が行う。
 * ここを分離しているのはテストのため（DOM無しで検証できるようにする）。
 */
export function toggleFavoriteId(current: string[], id: string): string[] {
  return current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
}

export function isFavoriteId(current: string[], id: string): boolean {
  return current.includes(id);
}
