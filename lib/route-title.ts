export function routeTitle(pathname: string): string {
  if (pathname === '/') return 'Dasbor';
  if (pathname === '/import') return 'Impor';
  if (pathname === '/mapping') return 'Pemetaan';
  if (pathname === '/export') return 'Ekspor';
  if (pathname === '/students') return 'Mahasiswa';
  if (pathname === '/students/') return 'Mahasiswa';
  if (pathname.startsWith('/students/')) {
    const nim = pathname.split('/')[2];
    return nim ? `Mahasiswa · ${nim}` : 'Mahasiswa';
  }
  return 'Dasbor';
}
