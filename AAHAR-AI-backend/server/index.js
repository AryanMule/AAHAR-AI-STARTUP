// ============================================================
// AAHAR-AI — Express Server
// ============================================================
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDb, closePool } = require('./db/db');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '..')));

// ── API Routes ─────────────────────────────────────────────
app.use('/api/auth', require('./routes/auth'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/scan', require('./routes/scan'));
app.use('/api/feedback', require('./routes/feedback'));
app.use('/api/products', require('./routes/products'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/chat', require('./routes/chat'));

// ── Health check ───────────────────────────────────────────
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', system: 'AAHAR-AI', version: '1.0.0', db: 'postgresql' });
});

// ── Fallback: serve index.html for any non-API route ───────
app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(__dirname, '..', 'index.html'));
    }
});

// ── Start ──────────────────────────────────────────────────
async function start() {
    try {
        await initDb();
        app.listen(PORT, () => {
            console.log(`\n🛡️  AAHAR-AI Server running on http://localhost:${PORT}`);
            console.log(`   API: http://localhost:${PORT}/api/health`);
            console.log(`   DB:  PostgreSQL\n`);
        });
    } catch (err) {
        console.error('❌ Failed to start server:', err);
        process.exit(1);
    }
}

start();

// Graceful shutdown
process.on('SIGINT', async () => {
    await closePool();
    process.exit(0);
});
