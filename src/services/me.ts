// Vero se l'utente collegato è l'autore indicato o un admin (il server ricontrolla comunque)
export function canDelete(authorId?: string | null): boolean {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  return (!!authorId && authorId === user.id) || (user.roles ?? []).includes('ADMIN');
}
