import { prisma } from '../prisma.js';
import { Router, Response } from 'express';
import { AuthRequest, authMiddleware, requireAdmin } from '../middleware/auth.js';

const router = Router();
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const MAX_LOGO_BASE64 = Math.ceil(MAX_LOGO_BYTES * 4 / 3) + 512;

export async function getShopSettings() {
  const s = await prisma.shopSettings.findUnique({ where: { id: 1 } });
  if (s) return s;
  return prisma.shopSettings.create({ data: { id: 1 } });
}

// Senza login: solo nome e logo, per la schermata di accesso
router.get('/public', async (_req, res: Response) => {
  try {
    const s = await prisma.shopSettings.findUnique({ where: { id: 1 }, select: { name: true, logoBase64: true, logoUrl: true, idleSeconds: true } });
    res.json({ name: s?.name || 'Centro Riparazioni', logo: s?.logoBase64 || s?.logoUrl || null, idleSeconds: s?.idleSeconds ?? 30 });
  } catch (error) {
    console.error('Errore impostazioni pubbliche:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

router.get('/', authMiddleware, async (_req: AuthRequest, res: Response) => {
  try { res.json(await getShopSettings()); }
  catch (e) { console.error('Errore lettura impostazioni:', e); res.status(500).json({ error: 'Errore del server' }); }
});

router.patch('/', authMiddleware, requireAdmin, async (req: AuthRequest, res: Response) => {
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};
  if (typeof body.name === 'string') {
    const v = body.name.trim();
    if (v.length < 1 || v.length > 120) return res.status(400).json({ error: 'Nome: 1-120 caratteri' });
    data.name = v;
  }
  if (typeof body.address === 'string') {
    if (body.address.length > 240) return res.status(400).json({ error: 'Indirizzo troppo lungo' });
    data.address = body.address.trim();
  }
  if (typeof body.phone === 'string') {
    if (body.phone.length > 60) return res.status(400).json({ error: 'Telefono troppo lungo' });
    data.phone = body.phone.trim();
  }
  if (typeof body.email === 'string') {
    if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) return res.status(400).json({ error: 'Email non valida' });
    data.email = body.email.trim();
  }
  if (typeof body.vat === 'string') {
    if (body.vat.length > 40) return res.status(400).json({ error: 'P.IVA troppo lunga' });
    data.vat = body.vat.trim();
  }
  if (body.custodyDays !== undefined) {
    const n = Number(body.custodyDays);
    if (!Number.isFinite(n) || n < 1 || n > 3650) return res.status(400).json({ error: 'Giorni custodia: 1-3650' });
    data.custodyDays = Math.floor(n);
  }
  if (body.idleSeconds !== undefined) {
    const n = Number(body.idleSeconds);
    if (!Number.isInteger(n) || n < 10 || n > 3600) return res.status(400).json({ error: 'Logout automatico: da 10 a 3600 secondi' });
    data.idleSeconds = n;
  }
  if (body.logoUrl === null || typeof body.logoUrl === 'string') {
    const u = body.logoUrl;
    if (u === null || u === '') data.logoUrl = null;
    else {
      try {
        const parsed = new URL(u);
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
      } catch { return res.status(400).json({ error: 'URL logo non valido (http/https)' }); }
      data.logoUrl = u.trim();
    }
  }
  if (body.logoBase64 === null || typeof body.logoBase64 === 'string') {
    const b = body.logoBase64;
    if (b === null || b === '') data.logoBase64 = null;
    else {
      if (!/^data:image\/(png|jpe?g|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(b)) {
        return res.status(400).json({ error: 'Logo: formato non supportato' });
      }
      if (b.length > MAX_LOGO_BASE64) return res.status(400).json({ error: 'Logo troppo grande (max 2 MB)' });
      data.logoBase64 = b;
    }
  }
  if (body.priceList !== undefined) {
    const list = body.priceList;
    const valid = Array.isArray(list) && list.length <= 200 && list.every((p: any) =>
      typeof p?.id === 'string' && typeof p.name === 'string' && p.name.trim().length > 0 && p.name.length <= 120 &&
      Number.isInteger(p.cents) && p.cents >= 0 && p.cents <= 10_000_000);
    if (!valid) return res.status(400).json({ error: 'Prezziario: ogni voce deve avere un nome e un prezzo valido' });
    data.priceList = list.map((p: any) => ({ id: p.id, name: p.name.trim(), cents: p.cents }));
  }
  if (body.reviewLinks !== undefined) {
    const links = body.reviewLinks;
    const valid = Array.isArray(links) && links.length <= 4 && links.every((l: any) =>
      typeof l?.id === 'string' && typeof l.label === 'string' && l.label.trim() && l.label.length <= 40 &&
      typeof l.url === 'string' && l.url.length <= 500 && /^https?:\/\/\S+$/.test(l.url.trim()) &&
      (l.icon == null || (typeof l.icon === 'string' && l.icon.length < 100_000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(l.icon))));
    if (!valid) return res.status(400).json({ error: 'Recensioni: ogni voce richiede un nome e un link che inizi con http:// o https://' });
    data.reviewLinks = links.map((l: any) => ({ id: l.id, label: l.label.trim(), url: l.url.trim(), icon: l.icon ?? null }));
  }
  try {
    await prisma.shopSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
    res.json(await getShopSettings());
  } catch (e) { console.error('Errore aggiornamento impostazioni:', e); res.status(500).json({ error: 'Salvataggio non riuscito' }); }
});

export default router;
