import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';
import { AuthRequest } from '../types';

const router = Router();

router.post('/', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { sessionId, title, url } = req.body;

    if (!sessionId || !title || !url) {
      return res.status(400).json({ error: 'sessionId, title e url são obrigatórios' });
    }

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: { content: true },
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    if (req.user!.role === 'DOCENTE' && session.content.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão' });
    }

    try { new URL(url); } catch {
      return res.status(400).json({ error: 'URL inválida' });
    }

    const link = await prisma.link.create({
      data: { sessionId, title, url },
    });

    res.status(201).json(link);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar link' });
  }
});

router.get('/session/:sessionId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const links = await prisma.link.findMany({
      where: { sessionId: req.params.sessionId },
      orderBy: { createdAt: 'asc' },
    });
    res.json(links);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar links' });
  }
});

router.delete('/:id', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const link = await prisma.link.findUnique({
      where: { id: req.params.id },
      include: { session: { include: { content: true } } },
    });

    if (!link) {
      return res.status(404).json({ error: 'Link não encontrado' });
    }

    if (req.user!.role === 'DOCENTE' && link.session.content.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão' });
    }

    await prisma.link.delete({ where: { id: req.params.id } });
    res.json({ message: 'Link eliminado com sucesso' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao eliminar link' });
  }
});

export default router;
