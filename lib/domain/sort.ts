export type Dir = "asc" | "desc";
export type Sort<K extends string> = { col: K; dir: Dir };

/** `?sort=due.asc`. `columns` lists the sortable columns with the direction the first click gives; anything else falls back. */
export function parseSort<K extends string>(raw: string, columns: Record<K, Dir>, fallback: Sort<K>): Sort<K> {
  const [col, dir] = raw.split(".");
  if (!Object.hasOwn(columns, col)) return fallback;
  return { col: col as K, dir: dir === "asc" || dir === "desc" ? dir : columns[col as K] };
}

/** What a click on a column header should sort by next: flip the active column, otherwise that column's first direction. */
export function nextSort<K extends string>(current: Sort<K>, col: K, columns: Record<K, Dir>): string {
  const dir = current.col === col ? (current.dir === "asc" ? "desc" : "asc") : columns[col];
  return `${col}.${dir}`;
}
