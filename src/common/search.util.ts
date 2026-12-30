
export function likePattern(search: string): string {
  const escaped = search.trim().replace(/[\\%_]/g, '\\$&');
  return `%${escaped}%`;
}
