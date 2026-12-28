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

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
// Logo (max 2 MB) e loghi dei link recensione (max 512 KB l'uno) in base64 superano il limite predefinito di 100 kB
app.use('/api/settings', express.json({ limit: '12mb' }));
app.use(express.json());

// Servire file statici (media caricati)
app.use('/uploads', express.static('uploads'));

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
