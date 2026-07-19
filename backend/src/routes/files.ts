import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';
import { upload, calculateChecksum } from '../lib/storage';
import { AuthRequest } from '../types';
import fs from 'fs';
import path from 'path';

const router = Router();

router.post(
  '/upload',
  authenticate,
  authorize('DOCENTE', 'ADMIN'),
  upload.single('file'),
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Nenhum ficheiro fornecido' });
      }

      const { sessionId, category, mandatory } = req.body;

      if (!sessionId) {
        return res.status(400).json({ error: 'sessionId é obrigatório' });
      }

      const session = await prisma.session.findUnique({ where: { id: sessionId } });
      if (!session) {
        return res.status(404).json({ error: 'Sessão não encontrada' });
      }

      const checksum = await calculateChecksum(req.file.path);

      const supportFile = await prisma.supportFile.create({
        data: {
          originalName: req.file.originalname,
          storedName: req.file.filename,
          mimeType: req.file.mimetype,
          size: req.file.size,
          checksum,
          category: category || 'OUTRO',
          mandatory: mandatory === 'true' || mandatory === true,
          sessionId,
          uploadedById: req.user!.userId,
        },
      });

      res.status(201).json(supportFile);
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Erro ao fazer upload' });
    }
  }
);

router.get('/:id/download', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const file = await prisma.supportFile.findUnique({ where: { id: req.params.id } });
    if (!file) {
      return res.status(404).json({ error: 'Ficheiro não encontrado' });
    }

    const uploadDir = process.env.UPLOAD_DIR || './src/uploads';
    const filePath = path.join(uploadDir, file.storedName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Ficheiro não encontrado no disco' });
    }

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.originalName)}"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao descarregar ficheiro' });
  }
});

router.get('/view/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const file = await prisma.supportFile.findUnique({ where: { id: req.params.id } });
    if (!file) {
      return res.status(404).json({ error: 'Ficheiro não encontrado' });
    }

    const uploadDir = process.env.UPLOAD_DIR || './src/uploads';
    const filePath = path.join(uploadDir, file.storedName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Ficheiro não encontrado no disco' });
    }

    const stat = fs.statSync(filePath);
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': file.mimeType,
      });

      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': file.mimeType,
      });
      fs.createReadStream(filePath).pipe(res);
    }
  } catch (error) {
    res.status(500).json({ error: 'Erro ao visualizar ficheiro' });
  }
});

router.patch('/:id/visibility', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const file = await prisma.supportFile.findUnique({
      where: { id: req.params.id },
      include: { session: { include: { content: true } } },
    });

    if (!file) {
      return res.status(404).json({ error: 'Ficheiro não encontrado' });
    }

    if (req.user!.role === 'DOCENTE' && file.session.content.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão' });
    }

    const { visible } = req.body;
    if (typeof visible !== 'boolean') {
      return res.status(400).json({ error: 'Campo visible é obrigatório (boolean)' });
    }

    const updated = await prisma.supportFile.update({
      where: { id: req.params.id },
      data: { visible },
    });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar visibilidade' });
  }
});

router.delete('/:id', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const file = await prisma.supportFile.findUnique({ where: { id: req.params.id } });
    if (!file) {
      return res.status(404).json({ error: 'Ficheiro não encontrado' });
    }

    const uploadDir = process.env.UPLOAD_DIR || './src/uploads';
    const filePath = path.join(uploadDir, file.storedName);

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await prisma.supportFile.delete({ where: { id: req.params.id } });
    res.json({ message: 'Ficheiro eliminado com sucesso' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao eliminar ficheiro' });
  }
});

export default router;
