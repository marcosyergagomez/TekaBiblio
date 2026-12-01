const GENRE_VARS: Record<string, string> = {
  TERROR: '--genre-terror',
  ROMANTICO: '--genre-romantico',
  FANTASIA: '--genre-fantasia',
  CIENCIA_FICCION: '--genre-ciencia',
  POLICIACO: '--genre-policiaco',
  HISTORICO: '--genre-historico',
  AVENTURA: '--genre-aventura',
  DRAMA: '--genre-drama',
  HUMOR: '--genre-humor',
  NO_FICCION: '--genre-noficcion',
};

export function hashString(input: string): number {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function genreCoverColors(
  genre?: string | null,
  seed?: string,
): { accentVar: string; wash: string } {
  const key = genre && GENRE_VARS[genre] ? genre : 'default';
  const accentVar =
    key === 'default' ? '--genre-default' : (GENRE_VARS[key] ?? '--genre-default');
  const hash = hashString(seed ?? genre ?? 'tekabiblio');
  const lightness = 18 + (hash % 14);
  const wash = `hsl(168 22% ${lightness}%)`;
  return { accentVar, wash };
}
