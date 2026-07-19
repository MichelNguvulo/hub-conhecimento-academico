import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';
import { validateContent, sanitizeInput } from '../lib/validation';
import { AuthRequest, ContentQuery } from '../types';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const {
      disciplineId, category, status, search,
      page = '1', limit = '12',
    } = req.query as unknown as ContentQuery;

    const pageNum = Math.max(1, parseInt(page as any) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit as any) || 12));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    if (req.user!.role === 'ALUNO') {
      where.status = 'PUBLICADO';
    } else if (status) {
      where.status = status;
    }

    if (disciplineId) where.disciplineId = disciplineId;
    if (category) where.category = category;
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
      ];
    }

    const [contents, total] = await Promise.all([
      prisma.content.findMany({
        where,
        include: {
          author: { select: { id: true, name: true, email: true } },
          discipline: { select: { id: true, name: true, code: true } },
          _count: { select: { sessions: true, submissions: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.content.count({ where }),
    ]);

    res.json({
      data: contents,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar conteúdos' });
  }
});

router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const content = await prisma.content.findUnique({
      where: { id: req.params.id },
      include: {
        author: { select: { id: true, name: true, email: true } },
        discipline: true,
        sessions: {
          orderBy: { order: 'asc' },
          include: {
            supportFiles: {
              select: { id: true, originalName: true, mimeType: true, category: true, mandatory: true, visible: true, size: true },
            },
            links: {
              select: { id: true, title: true, url: true, createdAt: true },
            },
          },
        },
        _count: { select: { sessions: true, submissions: true } },
      },
    });

    if (!content) {
      return res.status(404).json({ error: 'Conteúdo não encontrado' });
    }

    if (req.user!.role === 'ALUNO' && content.status !== 'PUBLICADO') {
      return res.status(403).json({ error: 'Conteúdo não está disponível' });
    }

    if (req.user!.role === 'ALUNO') {
      content.sessions = content.sessions.map(session => ({
        ...session,
        supportFiles: session.supportFiles.filter((f: any) => f.visible),
      }));
    }

    res.json(content);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao obter conteúdo' });
  }
});

router.post('/', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, category, tags, disciplineId } = req.body;

    const errors = validateContent({ title, category, disciplineId });
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Dados inválidos', details: errors });
    }

    const discipline = await prisma.discipline.findUnique({ where: { id: disciplineId } });
    if (!discipline) {
      return res.status(404).json({ error: 'Disciplina não encontrada' });
    }

    const content = await prisma.content.create({
      data: {
        title: sanitizeInput(title),
        description: description ? sanitizeInput(description) : null,
        category: sanitizeInput(category),
        tags: JSON.stringify(tags || []),
        status: 'PUBLICADO',
        disciplineId,
        authorId: req.user!.userId,
        publishedAt: new Date(),
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
        discipline: { select: { id: true, name: true, code: true } },
      },
    });

    res.status(201).json(content);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar conteúdo' });
  }
});

router.put('/:id', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const existing = await prisma.content.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Conteúdo não encontrado' });
    }

    if (req.user!.role === 'DOCENTE' && existing.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão para editar este conteúdo' });
    }

    const { title, description, category, tags, status, disciplineId } = req.body;

    const content = await prisma.content.update({
      where: { id: req.params.id },
      data: {
        ...(title && { title: sanitizeInput(title) }),
        ...(description !== undefined && { description: description ? sanitizeInput(description) : null }),
        ...(category && { category: sanitizeInput(category) }),
        ...(tags && { tags: JSON.stringify(tags) }),
        ...(status && { status }),
        ...(disciplineId && { disciplineId }),
        ...(status === 'PUBLICADO' && !existing.publishedAt && { publishedAt: new Date() }),
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
        discipline: { select: { id: true, name: true, code: true } },
      },
    });

    res.json(content);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar conteúdo' });
  }
});

router.delete('/:id', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const existing = await prisma.content.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Conteúdo não encontrado' });
    }

    if (req.user!.role === 'DOCENTE' && existing.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão para eliminar este conteúdo' });
    }

    await prisma.content.delete({ where: { id: req.params.id } });
    res.json({ message: 'Conteúdo eliminado com sucesso' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao eliminar conteúdo' });
  }
});

export default router;
