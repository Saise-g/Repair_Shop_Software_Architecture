import { prisma } from '../prisma.js';
import { logAction } from '../log.js';
import { fileUrl } from '../security.js';
import fs from 'fs';
import path from 'path';
import { Router, Response } from 'express';
import { TicketStatus, Prisma } from '@prisma/client';
import { AuthRequest, authMiddleware, eventsAuth, stationToken, requireAdmin } from '../middleware/auth.js';

const router = Router();

// Genera numero ticket progressivo (AAAAMMGG-001)
async function generateTicketNumber(): Promise<string> {
  const prefix = new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-';

  // Parte dal numero più alto di oggi: contare i ticket crea doppioni se ne manca uno
  const existing = await prisma.ticket.findMany({
    where: { ticketNumber: { startsWith: prefix } },
    select: { ticketNumber: true },
  });
  const last = existing.reduce((max, t) => Math.max(max, Number(t.ticketNumber.slice(prefix.length)) || 0), 0);

  return prefix + String(last + 1).padStart(3, '0');
}

// Data nel formato AAAA-MM-GG
const isDay = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

const listSelect = {
  id: true, ticketNumber: true, status: true, deviceDescription: true, issueDescription: true,
  createdAt: true, deliveredAt: true, location: true, urgent: true, pickupDate: true, callStatus: true,
  assignedTo: { select: { id: true, name: true, surname: true } },
  customer: { select: { name: true, surname: true, phone: true } },
  category: { select: { name: true } },
  media: { where: { type: 'IMAGE' as const }, orderBy: { createdAt: 'asc' as const }, take: 1, select: { filename: true } },
};

const toListItem = <T extends { media: { filename: string }[] }>(t: T) =>
  ({ ...t, media: t.media.map((m) => ({ url: fileUrl(m.filename) })) });

// Tecnico assegnabile: account attivo con ruolo Tecnico
const findTechnician = (id: unknown) =>
  prisma.user.findFirst({ where: { id: String(id), active: true, deletedAt: null, roles: { has: 'TECHNICIAN' } } });

// Lista tutti i ticket
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const where: Prisma.TicketWhereInput = {};
    if (q) {
      where.OR = [
        { ticketNumber: { contains: q, mode: 'insensitive' } },
        { deviceDescription: { contains: q, mode: 'insensitive' } },
        { issueDescription: { contains: q, mode: 'insensitive' } },
        { customer: { OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { surname: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q, mode: 'insensitive' } },
        ] } },
      ];
    }

    const tickets = await prisma.ticket.findMany({
      // Senza ricerca: solo ciò che è ancora in negozio, dal più vecchio (FIFO), urgenti davanti
      where: q ? where : { deliveredAt: null },
      take: q ? 25 : 500,
      select: listSelect,
      orderBy: [{ urgent: 'desc' }, { createdAt: 'asc' }],
    });
    res.json(tickets.map(toListItem));
  } catch (error) {
    console.error('Errore lista ticket:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Storico: ticket consegnati, a pagine
router.get('/archive', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const pageSize = 25;
    const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
    const where: Prisma.TicketWhereInput = { deliveredAt: { not: null } };
    const [total, tickets] = await Promise.all([
      prisma.ticket.count({ where }),
      prisma.ticket.findMany({ where, select: listSelect, orderBy: { deliveredAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    res.json({ items: tickets.map(toListItem), total, pageSize });
  } catch (error) {
    console.error('Errore storico:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

router.get('/technicians', authMiddleware, async (_req: AuthRequest, res: Response) => {
  try {
    res.json(await prisma.user.findMany({
      where: { active: true, deletedAt: null, roles: { has: 'TECHNICIAN' } },
      select: { id: true, name: true, surname: true },
      orderBy: { surname: 'asc' },
    }));
  } catch (error) {
    console.error('Errore elenco tecnici:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

router.get('/station-token', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId }, select: { id: true, tokenVersion: true } });
    res.json({ token: stationToken(user) });
  } catch (error) {
    console.error('Errore token postazione:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Nuovi check-in e dispositivi pronti dopo "since" (per le notifiche)
router.get('/events', eventsAuth, async (req: AuthRequest, res: Response) => {
  try {
    const now = new Date();
    const since = new Date(String(req.query.since ?? ''));
    if (Number.isNaN(since.getTime())) return res.json({ now, events: [] });
    // 5 secondi di margine; i doppioni vengono scartati dal browser
    const events = await prisma.ticketStatusChange.findMany({
      where: { changedAt: { gt: new Date(since.getTime() - 5000) } },
      include: { ticket: { select: { ticketNumber: true, deviceDescription: true } } },
      orderBy: { changedAt: 'asc' },
      take: 50,
    });
    res.json({ now, events });
  } catch (error) {
    console.error('Errore eventi ticket:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Postazione inviata dal browser
function stationOf(req: AuthRequest): string | null {
  const value = req.get('X-Station');
  return value === 'LAB' || value === 'FRONTDESK' ? value : null;
}

// Dati per riaprire una riparazione partendo dal numero del ticket
router.get('/by-number/:number', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ticket = await prisma.ticket.findUnique({
      where: { ticketNumber: req.params.number.trim() },
      select: {
        id: true, ticketNumber: true, categoryId: true, deviceDescription: true, deliveredAt: true, status: true,
        customer: { select: { id: true, name: true, surname: true, phone: true, email: true } },
      },
    });
    if (!ticket) return res.status(404).json({ error: 'Ticket non trovato' });
    res.json(ticket);
  } catch (error) {
    console.error('Errore ricerca ticket:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Singolo ticket con note
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ticket = await prisma.ticket.findUnique({
      where: { id: req.params.id },
      include: {
        customer: true,
        category: true,
        createdBy: {
          select: { id: true, name: true, surname: true },
        },
        assignedTo: {
          select: { id: true, name: true, surname: true },
        },
        notes: {
          include: {
            author: {
              select: { id: true, name: true, surname: true, username: true, roles: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        statusChanges: {
          orderBy: { changedAt: 'desc' },
          include: { changedBy: { select: { name: true, surname: true, username: true } } },
        },
        logs: { orderBy: { createdAt: 'desc' } },
        previousTicket: {
          include: { notes: { orderBy: { createdAt: 'desc' } } },
        },
      },
    });

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket non trovato' });
    }

    res.json(ticket);
  } catch (error) {
    console.error('Errore dettaglio ticket:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Crea nuovo ticket
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { customerId, categoryId, deviceDescription, issueDescription, quoteCents, quoteItemIds, diagnosisCents, previousTicketId, urgent, pickupDate, assignedToId } = req.body;

    if (assignedToId && !(await findTechnician(assignedToId))) return res.status(400).json({ error: 'Tecnico non valido' });

    if (pickupDate && !isDay(pickupDate)) return res.status(400).json({ error: 'Data di ritiro non valida' });

    if (!customerId || !categoryId || !deviceDescription || !issueDescription) {
      return res.status(400).json({ error: 'Tutti i campi sono obbligatori' });
    }
    if ([deviceDescription, issueDescription].some((v) => typeof v !== 'string' || v.length > 2000)) {
      return res.status(400).json({ error: 'Descrizione e problema: massimo 2000 caratteri' });
    }

    if (!Number.isInteger(quoteCents) || quoteCents < 0 || quoteCents > 10_000_000) {
      return res.status(400).json({ error: 'Preventivo iniziale non valido' });
    }
    if (diagnosisCents != null && (!Number.isInteger(diagnosisCents) || diagnosisCents < 0 || diagnosisCents > 10_000_000)) {
      return res.status(400).json({ error: 'Costo di diagnosi non valido' });
    }
    if (previousTicketId && !(await prisma.ticket.findFirst({ where: { id: previousTicketId, customerId } }))) {
      return res.status(400).json({ error: 'Il ticket precedente non è di questo cliente' });
    }
    // Copia le voci scelte: modifiche successive al prezziario non toccano il ticket
    const settings = await prisma.shopSettings.findUnique({ where: { id: 1 } });
    const priceList = (settings?.priceList ?? []) as { id: string; name: string; cents: number }[];
    const quoteItems = priceList
      .filter((p) => Array.isArray(quoteItemIds) && quoteItemIds.includes(p.id))
      .map(({ name, cents }) => ({ name, cents }));

    // Se due check-in avvengono insieme il numero può coincidere: riprova
    const createTicket = async (attempt = 1) => {
      const ticketNumber = await generateTicketNumber();
      try {
        return await prisma.ticket.create({
          data: {
            ticketNumber,
            customerId,
            categoryId,
            deviceDescription,
            issueDescription,
            quoteCents,
            previousTicketId: previousTicketId || null,
            quoteItems,
            diagnosisCents: diagnosisCents || null,
            createdById: req.userId!,
            assignedToId: assignedToId || null,
            urgent: urgent === true,
            pickupDate: pickupDate || null,
            location: stationOf(req),
            status: 'QUEUE',
          },
          include: {
            customer: true,
            category: true,
          },
        });
      } catch (error) {
        const duplicate = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
        if (duplicate && attempt < 5) return createTicket(attempt + 1);
        throw error;
      }
    };
    const ticket = await createTicket();

    // Registra creazione come primo cambio stato
    await prisma.ticketStatusChange.create({
      data: {
        ticketId: ticket.id,
        oldStatus: 'QUEUE',
        newStatus: 'QUEUE',
        changedById: req.userId!,
        station: stationOf(req),
      },
    });

    res.status(201).json(ticket);
  } catch (error) {
    console.error('Errore creazione ticket:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Aggiorna stato ticket
router.patch('/:id/status', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Stato obbligatorio' });
    }

    const validStatuses: TicketStatus[] = [
      'QUEUE', 'IN_PROGRESS', 'SUSPENDED', 'WAITING_PARTS',
      'COMPLETED', 'WAITING_APPROVAL', 'CANCELLED',
    ];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Stato non valido' });
    }

    // Ottieni stato attuale
    const currentTicket = await prisma.ticket.findUnique({
      where: { id: req.params.id },
    });

    if (!currentTicket) {
      return res.status(404).json({ error: 'Ticket non trovato' });
    }

    const oldStatus = currentTicket.status;
    if (oldStatus === status) return res.json(currentTicket);

    // Aggiorna ticket
    const ticket = await prisma.ticket.update({
      where: { id: req.params.id },
      // La posizione segue il terminale; da "Nessuna postazione" resta invariata
      data: { status, location: stationOf(req) ?? undefined },
      include: {
        customer: true,
        category: true,
      },
    });

    // Registra cambio stato
    await prisma.ticketStatusChange.create({
      data: {
        ticketId: ticket.id,
        oldStatus,
        newStatus: status,
        changedById: req.userId!,
        station: stationOf(req),
      },
    });

    res.json(ticket);
  } catch (error) {
    console.error('Errore aggiornamento stato:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Aggiungi nota a ticket
router.post('/:id/notes', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { content, isInternal } = req.body;
    if (content && (typeof content !== 'string' || content.length > 5000)) {
      return res.status(400).json({ error: 'Nota troppo lunga (massimo 5000 caratteri)' });
    }

    if (!content) {
      return res.status(400).json({ error: 'Contenuto nota obbligatorio' });
    }

    const note = await prisma.ticketNote.create({
      data: {
        ticketId: req.params.id,
        authorId: req.userId!,
        content,
        isInternal: isInternal || false,
      },
      include: {
        author: {
          select: { id: true, name: true, surname: true, username: true, roles: true },
        },
      },
    });

    await logAction(req.params.id, req.userId!, `Nota ${note.isInternal ? 'interna' : 'per il cliente'} aggiunta: ${note.content}`);
    res.status(201).json(note);
  } catch (error) {
    console.error('Errore aggiunta nota:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Elimina nota: solo l'autore o un admin
router.delete('/:id/notes/:noteId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const note = await prisma.ticketNote.findFirst({ where: { id: req.params.noteId, ticketId: req.params.id } });
    if (!note) return res.status(404).json({ error: 'Nota non trovata' });
    if (note.authorId !== req.userId && !req.userRoles?.includes('ADMIN')) {
      return res.status(403).json({ error: "Solo l'autore o un admin può eliminare la nota" });
    }
    await prisma.ticketNote.delete({ where: { id: note.id } });
    await logAction(req.params.id, req.userId!, `Nota ${note.isInternal ? 'interna' : 'per il cliente'} eliminata: ${note.content}`);
    res.json({ message: 'Nota eliminata' });
  } catch (error) {
    console.error('Errore eliminazione nota:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Voci di lavorazione
router.patch('/:id/work', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { items } = req.body;
    const valid = Array.isArray(items) && items.length <= 100 && items.every((i: any) =>
      typeof i?.name === 'string' && i.name.trim() && i.name.length <= 200 &&
      Number.isInteger(i.cents) && i.cents >= 0 && i.cents <= 10_000_000);
    if (!valid) return res.status(400).json({ error: 'Ogni voce deve avere una descrizione e un prezzo valido' });
    const before = await prisma.ticket.findUnique({ where: { id: req.params.id }, select: { workItems: true } });
    if (!before) return res.status(404).json({ error: 'Ticket non trovato' });
    const next: { name: string; cents: number }[] = items.map((i: any) => ({ name: i.name.trim(), cents: i.cents }));
    await prisma.ticket.update({ where: { id: req.params.id }, data: { workItems: next } });

    // Confronta le voci per elencare aggiunte e rimozioni (una modifica vale come entrambe)
    const label = (i: { name: string; cents: number }) => `${i.name} (${(i.cents / 100).toFixed(2)} €)`;
    const removed = ((before.workItems ?? []) as { name: string; cents: number }[]).map(label);
    const added: string[] = [];
    for (const item of next.map(label)) {
      const at = removed.indexOf(item);
      if (at >= 0) removed.splice(at, 1);
      else added.push(item);
    }
    for (const item of added) await logAction(req.params.id, req.userId!, `Lavorazione aggiunta: ${item}`);
    for (const item of removed) await logAction(req.params.id, req.userId!, `Lavorazione rimossa: ${item}`);
    res.json({ message: 'Salvato' });
  } catch (error) {
    console.error('Errore lavorazioni:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Assegna ticket a tecnico
router.patch('/:id/assign', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { assignedToId } = req.body;
    const technician = assignedToId ? await findTechnician(assignedToId) : null;
    if (assignedToId && !technician) return res.status(400).json({ error: 'Tecnico non valido' });

    const ticket = await prisma.ticket.update({
      where: { id: req.params.id },
      data: { assignedToId: technician?.id ?? null },
      select: { id: true },
    });

    await logAction(req.params.id, req.userId!, technician ? `Assegnato al tecnico ${technician.name} ${technician.surname}` : 'Tecnico rimosso');
    res.json(ticket);
  } catch (error) {
    console.error('Errore assegnazione ticket:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Consegna al cliente, indipendente dallo stato della riparazione
router.patch('/:id/delivery', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { delivered } = req.body;
    if (typeof delivered !== 'boolean') return res.status(400).json({ error: 'Valore non valido' });
    // La condizione evita di spostare la data se la consegna era già registrata
    const { count } = await prisma.ticket.updateMany({
      where: { id: req.params.id, deliveredAt: delivered ? null : { not: null } },
      data: { deliveredAt: delivered ? new Date() : null },
    });
    if (count) await logAction(req.params.id, req.userId!, delivered ? 'Consegnato al cliente' : 'Consegna annullata');
    res.json({ message: 'Salvato' });
  } catch (error) {
    console.error('Errore consegna:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Esito della chiamata al cliente; data e ora restano nello storico
router.patch('/:id/call', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const labels: Record<string, string> = {
      YES: 'Cliente chiamato: ha risposto', NO: 'Cliente chiamato: nessuna risposta', MESSAGE: 'Inviato messaggio al cliente',
    };
    const status = String(req.body.status);
    if (!Object.hasOwn(labels, status)) return res.status(400).json({ error: 'Esito non valido' });
    await prisma.ticket.update({ where: { id: req.params.id }, data: { callStatus: status } });
    await logAction(req.params.id, req.userId!, labels[status]);
    res.json({ message: 'Salvato' });
  } catch (error) {
    console.error('Errore chiamata:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Urgenza, data di ritiro e descrizione del dispositivo
router.patch('/:id/details', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { urgent, pickupDate, deviceDescription } = req.body;
    const data: Prisma.TicketUpdateInput = {};
    const changes: string[] = [];
    if (typeof urgent === 'boolean') {
      data.urgent = urgent;
      changes.push(urgent ? 'Segnato come urgente' : 'Urgenza rimossa');
    }
    if (pickupDate !== undefined) {
      if (pickupDate !== null && !isDay(pickupDate)) return res.status(400).json({ error: 'Data di ritiro non valida' });
      data.pickupDate = pickupDate;
      changes.push(pickupDate ? `Data di ritiro: ${pickupDate.split('-').reverse().join('/')}` : 'Data di ritiro rimossa');
    }
    const current = await prisma.ticket.findUnique({ where: { id: req.params.id } });
    if (!current) return res.status(404).json({ error: 'Ticket non trovato' });
    if (deviceDescription !== undefined) {
      if (!req.userRoles?.some((r) => r === 'TECHNICIAN' || r === 'ADMIN')) {
        return res.status(403).json({ error: 'Solo tecnici e admin possono modificare la descrizione' });
      }
      if (typeof deviceDescription !== 'string' || !deviceDescription.trim() || deviceDescription.length > 2000) {
        return res.status(400).json({ error: 'Descrizione non valida' });
      }
      data.deviceDescription = deviceDescription.trim();
      changes.push(`Descrizione modificata da «${current.deviceDescription}» a «${deviceDescription.trim()}»`);
    }
    await prisma.ticket.update({ where: { id: current.id }, data });
    for (const change of changes) await logAction(current.id, req.userId!, change);
    res.json({ message: 'Salvato' });
  } catch (error) {
    console.error('Errore dettagli ticket:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Posizione scelta a mano
router.patch('/:id/location', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { location } = req.body;
    if (location !== null && location !== 'LAB' && location !== 'FRONTDESK') {
      return res.status(400).json({ error: 'Posizione non valida' });
    }
    await prisma.ticket.update({ where: { id: req.params.id }, data: { location } });
    const name = location === 'LAB' ? 'In laboratorio' : location === 'FRONTDESK' ? 'In negozio' : 'Non indicata';
    await logAction(req.params.id, req.userId!, `Posizione impostata: ${name}`);
    res.json({ message: 'Posizione aggiornata' });
  } catch (error) {
    console.error('Errore posizione:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Data di accettazione (solo admin)
router.patch('/:id/date', authMiddleware, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const date = new Date(String(req.body.createdAt));
    // La pulizia notturna elimina i ticket oltre i due anni: una data più vecchia li cancellerebbe
    const limit = new Date();
    limit.setFullYear(limit.getFullYear() - 2);
    if (Number.isNaN(date.getTime()) || date > new Date() || date <= limit) {
      return res.status(400).json({ error: 'La data non può essere futura né più vecchia di due anni' });
    }
    const ticket = await prisma.ticket.findUnique({ where: { id: req.params.id } });
    if (!ticket) return res.status(404).json({ error: 'Ticket non trovato' });
    await prisma.ticket.update({ where: { id: ticket.id }, data: { createdAt: date } });
    const format = (d: Date) => d.toLocaleString('it-IT', { timeZone: 'Europe/Rome' });
    await logAction(ticket.id, req.userId!, `Data di accettazione modificata da ${format(ticket.createdAt)} a ${format(date)}`);
    res.json({ message: 'Data aggiornata' });
  } catch (error) {
    console.error('Errore modifica data:', error);
    res.status(500).json({ error: 'Errore del server' });
  }
});

// Eliminazione definitiva (solo admin)
router.delete('/:id', authMiddleware, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const ticket = await prisma.ticket.findUnique({ where: { id: req.params.id }, include: { media: true } });
    if (!ticket) return res.status(404).json({ error: 'Ticket non trovato' });
    await prisma.ticket.delete({ where: { id: ticket.id } });
    for (const media of ticket.media) {
      fs.rmSync(path.join(process.cwd(), 'uploads', media.filename), { force: true });
    }
    res.json({ message: 'Ticket eliminato' });
  } catch (error) {
    console.error('Errore eliminazione ticket:', error);
    res.status(500).json({ error: 'Eliminazione non riuscita' });
  }
});

export default router;
