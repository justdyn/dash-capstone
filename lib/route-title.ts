export function routeTitle(pathname: string): string {
  if (pathname === '/') return 'Dasbor';
  if (pathname === '/import') return 'Impor';
  if (pathname === '/export') return 'Ekspor';
  if (pathname === '/users') return 'Pengguna';
  if (pathname === '/students') return 'Mahasiswa';
  if (pathname === '/students/') return 'Mahasiswa';
  if (pathname.startsWith('/cpl/')) {
    const code = pathname.split('/')[2];
    return code ? `CPL · ${decodeURIComponent(code)}` : 'CPL';
  }
  if (pathname.startsWith('/students/')) {
    const nim = pathname.split('/')[2];
    return nim ? `Mahasiswa · ${nim}` : 'Mahasiswa';
  }
  return 'Dasbor';
}
