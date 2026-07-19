import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import path from 'path';

import authRoutes from './routes/auth';
import contentRoutes from './routes/content';
import submissionRoutes from './routes/submissions';
import fileRoutes from './routes/files';
import progressRoutes from './routes/progress';
import disciplineRoutes from './routes/disciplines';
import linkRoutes from './routes/links';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.resolve(process.env.UPLOAD_DIR || './src/uploads')));
app.use('/receipts', express.static(path.resolve(process.env.RECEIPT_DIR || './src/receipts')));

app.use('/api/auth', authRoutes);
app.use('/api/contents', contentRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/disciplines', disciplineRoutes);
app.use('/api/links', linkRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve o frontend (build do Vite) a partir do mesmo serviço.
// Isto evita ter dois domínios diferentes (o frontend chama a API em '/api', caminho relativo).
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
app.use(express.static(frontendDist));
app.get(/^(?!\/api|\/uploads|\/receipts).*/, (req, res) => {
  res.sendFile(path.join(frontendDist, 'index.html'));
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Ficheiro demasiado grande (máximo 50MB)' });
  }

  if (err.message && err.message.includes('Tipo de ficheiro não permitido')) {
    return res.status(415).json({ error: err.message });
  }

  res.status(500).json({ error: 'Erro interno do servidor' });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`🚀 Servidor a correr em http://localhost:${PORT}`);
    console.log(`📋 Endpoints disponíveis:`);
    console.log(`   POST   /api/auth/register`);
    console.log(`   POST   /api/auth/login`);
    console.log(`   GET    /api/auth/me`);
    console.log(`   GET    /api/contents`);
    console.log(`   POST   /api/contents`);
    console.log(`   GET    /api/contents/:id`);
    console.log(`   PUT    /api/contents/:id`);
    console.log(`   DELETE /api/contents/:id`);
    console.log(`   POST   /api/submissions`);
    console.log(`   GET    /api/submissions`);
    console.log(`   GET    /api/submissions/:id/receipt`);
    console.log(`   POST   /api/files/upload`);
    console.log(`   GET    /api/files/view/:id`);
    console.log(`   GET    /api/progress/content/:contentId`);
    console.log(`   POST   /api/progress/session/:sessionId/complete`);
    console.log(`   GET    /api/progress/dashboard`);
    console.log(`   GET    /api/disciplines`);
  });
}

export default app;
