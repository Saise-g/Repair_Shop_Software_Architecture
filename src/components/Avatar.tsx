import type { User } from '../types';

// Immagine profilo; senza immagine mostra le iniziali
export default function Avatar({ user, className }: { user: Partial<User>; className: string }) {
  if (user.avatar) return <img src={user.avatar} alt="" className={`${className} object-cover`} />;
  return <span className={className}>{`${user.name?.[0] ?? ''}${user.surname?.[0] ?? ''}`.toUpperCase() || '?'}</span>;
}

// Ritaglia al centro e riduce a 256 px, così l'immagine pesa poco nel database
export async function resizeImage(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  canvas.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
  return canvas.toDataURL('image/jpeg', 0.85);
}
