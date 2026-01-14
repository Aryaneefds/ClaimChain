// ClaimChain Backend - Main Entry Point
// ======================================
//
// Express server setup with all middleware and routes.

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { serverConfig, corsConfig, rateLimitConfig } from './config/index.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import archiveRoutes from './routes/archives.js';
import { countEvents } from './events/event-store.js';

const app = express();

// =============================================================================
// SECURITY MIDDLEWARE
// =============================================================================

// Helmet for security headers
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: corsConfig.origin,
    credentials: true,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Rate limiting
const limiter = rateLimit({
  windowMs: rateLimitConfig.windowMs,
  max: rateLimitConfig.maxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' },
});

app.use(limiter);

// Body parsing
app.use(express.json({ limit: '100kb' }));

// =============================================================================
// ROUTES
// =============================================================================

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const eventCount = await countEvents();
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      eventCount,
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Database connection failed',
    });
  }
});

// Public routes (read-only)
app.use('/', publicRoutes);

// Archive routes (read-only, public access to archived sources)
app.use('/archives', archiveRoutes);

// Auth routes
app.use('/auth', authRoutes);

// Admin routes (protected)
app.use('/admin', adminRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

// =============================================================================
// SERVER STARTUP
// =============================================================================

const port = serverConfig.port;

app.listen(port, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                      CLAIMCHAIN BACKEND                       ║
╠═══════════════════════════════════════════════════════════════╣
║  Server running on port ${port}                                  ║
║  Environment: ${serverConfig.nodeEnv.padEnd(15)}                        ║
║                                                               ║
║  Public endpoints:                                            ║
║    GET  /claims              - List all claims                ║
║    GET  /claims/:id          - Get claim by ID                ║
║    GET  /claims/:id/timeline - Get claim timeline             ║
║    GET  /sources             - List all sources               ║
║    GET  /sources/:name/stats - Get source statistics          ║
║                                                               ║
║  Archive endpoints:                                           ║
║    GET  /archives/:id        - Get archive metadata           ║
║    GET  /archives/:id/html   - Get archived HTML content      ║
║    GET  /archives/:id/verify - Verify archive integrity       ║
║                                                               ║
║  Admin endpoints (requires auth):                             ║
║    POST /admin/claims        - Create claim                   ║
║    POST /admin/corrections   - Add correction                 ║
║    POST /admin/claims/:id/link-correction - Link correction   ║
║    GET  /admin/events        - View event log                 ║
║                                                               ║
║  Auth endpoints:                                              ║
║    POST /auth/login          - Admin login                    ║
║    GET  /auth/verify         - Verify token                   ║
║                                                               ║
║  IMMUTABILITY ENFORCED AT DATABASE LEVEL                      ║
║  SOURCE ARCHIVING ENABLED                                     ║
╚═══════════════════════════════════════════════════════════════╝
  `);
});

export default app;
