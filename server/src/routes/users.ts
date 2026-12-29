import { prisma } from '../prisma.js';
import { Router, Response } from 'express';
import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AuthRequest, authMiddleware, requireAdmin } from '../middleware/auth.js';
import { newBadgeCode, hashBadge } from '../security.js';

const router = Router();
const ROLE_VALUES = ['ADMIN', 'RECEPTIONIST', 'TECHNICIAN'] as const;

const userSelect = {
  id: true, username: true, name: true, surname: true, roles: true,
  badgeHash: true, avatar: true, active: true, createdAt: true, updatedAt: true,
  _count: { select: { createdTickets: true, assignedTickets: true, notes: true } },
};

// L'impronta del badge non lascia mai il server: al browser basta sapere se esiste
function serialize({ badgeHash, ...u }: any) { return { ...u, hasBadge: !!badgeHash, role: u.roles[0] }; }

const usernameRule = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9._-]{3,32}$/, 'Username: 3-32 caratteri, solo minuscole, numeri, punto, underscore, trattino');
const rolesRule = z.array(z.enum(ROLE_VALUES)).min(1, 'Seleziona almeno un ruolo').max(3)
  .transform((r) => Array.from(new Set(r)) as UserRole[]);

const createSchema = z.object({
  username: usernameRule,
  name: z.string().trim().min(1, 'Nome obbligatorio').max(60),
  surname: z.string().trim().min(1, 'Cognome obbligatorio').max(60),
  password: z.string().min(8, 'La password deve avere almeno 8 caratteri').max(128),
  roles: rolesRule,
  active: z.boolean().optional(),
});

const updateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  surname: z.string().trim().min(1).max(60).optional(),
  roles: rolesRule.optional(),
  active: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

function firstIssue(err: z.ZodError) { return err.issues[0]?.message ?? 'Dati non validi'; }

async function otherActiveAdmins(excludeId: string) {
  return prisma.user.count({ where: { active: true, roles: { has: UserRole.ADMIN }, id: { not: excludeId } } });
}

router.use(authMiddleware, requireAdmin);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const role = String(req.query.role ?? '').trim();
    const status = String(req.query.status ?? 'all').trim();
    const where: Record<string, unknown> = { deletedAt: null };
    if (q) where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { surname: { contains: q, mode: 'insensitive' } },
      { username: { contains: q, mode: 'insensitive' } },
    ];
    if (ROLE_VALUES.includes(role as UserRole)) where.roles = { has: role as UserRole };
    if (status === 'active') where.active = true;
    if (status === 'archived') where.active = false;
    const users = await prisma.user.findMany({ where, select: userSelect, orderBy: [{ active: 'desc' }, { surname: 'asc' }] });
    res.json(users.map(serialize));
  } catch (e) { console.error('Errore lista utenti:', e); res.status(500).json({ error: 'Errore del server' }); }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: firstIssue(parsed.error) });
  try {
    const data = parsed.data;
    const existing = await prisma.user.findUnique({ where: { username: data.username } });
    if (existing) return res.status(409).json({ error: `L'username "${data.username}" è già in uso` });
    const created = await prisma.user.create({
      data: {
        username: data.username, name: data.name, surname: data.surname,
        passwordHash: await bcrypt.hash(data.password, 12),
        roles: data.roles, active: data.active ?? true,
      },
      select: userSelect,
    });
    res.status(201).json(serialize(created));
  } catch (e) { console.error('Errore creazione utente:', e); res.status(500).json({ error: 'Errore durante la creazione' }); }
});

router.patch('/:id', async (req: AuthRequest, res: Response) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: firstIssue(parsed.error) });
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target || target.deletedAt) return res.status(404).json({ error: 'Account non trovato' });
    const data = parsed.data;
    const nextRoles = data.roles ?? target.roles;
    const nextActive = data.active ?? target.active;
    const isSelf = target.id === req.userId;
    if (isSelf && data.active === false) return res.status(400).json({ error: 'Non puoi disattivare il tuo stesso account' });
    if (isSelf && !nextRoles.includes(UserRole.ADMIN)) return res.status(400).json({ error: 'Non puoi rimuovere il ruolo Admin dal tuo account' });
    const losesAdmin = target.active && target.roles.includes(UserRole.ADMIN) && !(nextActive && nextRoles.includes(UserRole.ADMIN));
    if (losesAdmin && (await otherActiveAdmins(target.id)) === 0) return res.status(400).json({ error: 'Deve restare almeno un amministratore attivo' });
    const updated = await prisma.user.update({
      where: { id: target.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.surname !== undefined ? { surname: data.surname } : {}),
        ...(data.roles !== undefined ? { roles: data.roles } : {}),
        ...(data.active !== undefined ? { active: data.active } : {}),
        // Con la nuova password le sessioni aperte non valgono più
        ...(data.password ? { passwordHash: await bcrypt.hash(data.password, 12), tokenVersion: { increment: 1 } } : {}),
      },
      select: userSelect,
    });
    res.json(serialize(updated));
  } catch (e) { console.error('Errore aggiornamento utente:', e); res.status(500).json({ error: 'Errore durante l\'aggiornamento' }); }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target || target.deletedAt) return res.status(404).json({ error: 'Account non trovato' });
    if (target.id === req.userId) return res.status(400).json({ error: 'Non puoi archiviare il tuo stesso account' });
    if (target.active && target.roles.includes(UserRole.ADMIN) && (await otherActiveAdmins(target.id)) === 0) {
      return res.status(400).json({ error: 'Deve restare almeno un amministratore attivo' });
    }
    const archived = await prisma.user.update({ where: { id: target.id }, data: { active: false }, select: userSelect });
    res.json(serialize(archived));
  } catch (e) { console.error('Errore archiviazione:', e); res.status(500).json({ error: 'Errore durante l\'archiviazione' }); }
});

router.post('/:id/restore', async (req: AuthRequest, res: Response) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target || target.deletedAt) return res.status(404).json({ error: 'Account non trovato' });
    const restored = await prisma.user.update({ where: { id: target.id }, data: { active: true }, select: userSelect });
    res.json(serialize(restored));
  } catch (e) { console.error('Errore ripristino:', e); res.status(500).json({ error: 'Errore durante il ripristino' }); }
});

// Nuovo badge: il codice si vede solo in questa risposta, quello precedente smette di funzionare
router.post('/:id/badge', async (req: AuthRequest, res: Response) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target?.active || target.deletedAt) return res.status(404).json({ error: 'Account non trovato o archiviato' });
    const code = newBadgeCode();
    await prisma.user.update({
      where: { id: target.id },
      // Sostituendo il badge di un altro si chiudono anche le sue sessioni
      data: { badgeHash: hashBadge(code), ...(target.id !== req.userId ? { tokenVersion: { increment: 1 } } : {}) },
    });
    res.json({ code });
  } catch (e) { console.error('Errore creazione badge:', e); res.status(500).json({ error: 'Badge non creato' }); }
});

router.delete('/:id/badge', async (req: AuthRequest, res: Response) => {
  try {
    await prisma.user.update({
      where: { id: req.params.id },
      data: { badgeHash: null, ...(req.params.id !== req.userId ? { tokenVersion: { increment: 1 } } : {}) },
    });
    res.json({ message: 'Badge revocato' });
  } catch (e) { console.error('Errore revoca badge:', e); res.status(500).json({ error: 'Revoca non riuscita' }); }
});

// Immagine profilo (data URL ridotta dal browser); null la rimuove
router.put('/:id/avatar', async (req: AuthRequest, res: Response) => {
  try {
    const { avatar } = req.body;
    if (avatar !== null && !(typeof avatar === 'string' && avatar.length < 90_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar))) {
      return res.status(400).json({ error: 'Immagine non valida' });
    }
    await prisma.user.update({ where: { id: req.params.id }, data: { avatar } });
    res.json({ message: 'Immagine salvata' });
  } catch (e) { console.error('Errore immagine profilo:', e); res.status(500).json({ error: 'Salvataggio non riuscito' }); }
});

// Elimina definitivamente un account archiviato
router.delete('/:id/permanent', async (req: AuthRequest, res: Response) => {
  try {
    const target = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { createdTickets: true, assignedTickets: true, notes: true, statusChanges: true, uploadedMedia: true } } },
    });
    if (!target || target.deletedAt) return res.status(404).json({ error: 'Account non trovato' });
    if (target.id === req.userId || target.active) return res.status(400).json({ error: 'Archivia l\'account prima di eliminarlo' });

    if (Object.values(target._count).every((n) => n === 0)) {
      await prisma.user.delete({ where: { id: target.id } });
    } else {
      // Lo storico punta a questo account: resta solo il nome, senza accesso, username o badge
      await prisma.user.update({
        where: { id: target.id },
        data: { deletedAt: new Date(), avatar: null, username: `del-${target.id.slice(0, 8)}`, badgeHash: null, passwordHash: '', roles: [] },
      });
    }
    res.json({ message: 'Account eliminato' });
  } catch (e) { console.error('Errore eliminazione account:', e); res.status(500).json({ error: 'Eliminazione non riuscita' }); }
});

export default router;
