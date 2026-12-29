import { prisma } from './prisma.js';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import customerRoutes from './routes/customers.js';
import categoryRoutes from './routes/categories.js';
import ticketRoutes from './routes/tickets.js';
import userRoutes from './routes/users.js';
import settingsRoutes from './routes/settings.js';
import mediaRoutes from './routes/media.js';
import { startCleanupJob } from './jobs/cleanup.js';
import { migrateDelivered } from './migrate.js';
import { checkFileSignature } from './security.js';
import { UPLOAD_DIR } from './config.js';
import multer from 'multer';

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
  next();
});
// Indirizzi da cui si può aprire il sito: localhost più quelli in HOST_IP (separati da virgola)
const list = (value?: string) => (value ?? '').split(',').map((v) => v.trim()).filter(Boolean);
const origins = [
  ...['localhost', ...list(process.env.HOST_IP)].map((host) => `http://${host}:3000`),
  ...list(process.env.FRONTEND_URL),
];
app.use(cors({
  origin: origins,
  credentials: true,
}));
// Il logo in base64 (max 2 MB) supera il limite predefinito di 100 kB
app.use('/api/settings', express.json({ limit: '3mb' }));
app.use(express.json());

// Servire file statici (media caricati)
// Solo con link firmato e a tempo
app.use('/uploads', checkFileSignature, express.static(UPLOAD_DIR));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Test database connection
app.get('/db-test', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'Database connected' });
  } catch (error) {
    res.status(500).json({ error: 'Database connection failed' });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/users', userRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/media', mediaRoutes);

// Root
app.get('/api', (req, res) => {
  res.json({ 
    message: 'Repair Shop API v1.0',
    endpoints: {
      auth: '/api/auth',
      customers: '/api/customers',
      categories: '/api/categories',
      tickets: '/api/tickets',
      users: '/api/users',
      media: '/api/media',
    }
  });
});

// Errori di caricamento e richieste malformate: risposta leggibile, senza dettagli interni
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof multer.MulterError || err?.message?.startsWith('Tipo di file')) {
    return res.status(400).json({ error: err.message });
  }
  if (err?.status === 400 || err?.status === 413) return res.status(err.status).json({ error: 'Richiesta non valida o troppo grande' });
  console.error('Errore non gestito:', err);
  res.status(500).json({ error: 'Errore del server' });
});

// Se le colonne non esistono ancora (db push non eseguito) si limita ad avvisare
migrateDelivered().catch(() => console.warn('Aggiorna il database con "npx prisma db push" e riavvia il backend'));

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  
  // Avvia il job di pulizia automatica
  startCleanupJob();
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});
