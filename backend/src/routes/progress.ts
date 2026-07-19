import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';
import { AuthRequest } from '../types';

const router = Router();

router.get('/content/:contentId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const contentId = req.params.contentId;
    const userId = req.user!.userId;

    const content = await prisma.content.findUnique({
      where: { id: contentId },
      include: {
        sessions: {
          orderBy: { order: 'asc' },
          include: {
            supportFiles: {
              select: { id: true, mandatory: true, visible: true },
            },
          },
        },
      },
    });

    if (!content) {
      return res.status(404).json({ error: 'Conteúdo não encontrado' });
    }

    const progress = await prisma.progress.findMany({
      where: { userId, contentId },
    });

    const completedSessionIds = new Set(progress.filter(p => p.completed).map(p => p.sessionId));

    const sessionStatus = content.sessions.map((session: any) => {
      const mandatoryFiles = session.supportFiles.filter((f: any) => f.mandatory && (f.visible !== false));
      const allMandatoryUploaded = mandatoryFiles.length > 0;
      const isCompleted = completedSessionIds.has(session.id);

      return {
        sessionId: session.id,
        title: session.title,
        order: session.order,
        isCompleted,
        isAvailable: allMandatoryUploaded || req.user!.role !== 'ALUNO',
        mandatoryFilesCount: mandatoryFiles.length,
      };
    });

    const totalSessions = content.sessions.length;
    const completedSessions = sessionStatus.filter((s: any) => s.isCompleted).length;
    const percentage = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;

    res.json({
      contentId,
      totalSessions,
      completedSessions,
      percentage,
      sessions: sessionStatus,
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao obter progresso' });
  }
});

router.post('/session/:sessionId/complete', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const sessionId = req.params.sessionId;
    const userId = req.user!.userId;

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: { content: true },
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    if (session.content.status !== 'PUBLICADO' && req.user!.role === 'ALUNO') {
      return res.status(403).json({ error: 'Conteúdo não disponível' });
    }

    const existing = await prisma.progress.findUnique({
      where: { userId_sessionId: { userId, sessionId } },
    });

    if (existing) {
      if (existing.completed) {
        return res.json(existing);
      }
      const updated = await prisma.progress.update({
        where: { id: existing.id },
        data: { completed: true, viewedAt: new Date() },
      });
      return res.json(updated);
    }

    const progress = await prisma.progress.create({
      data: {
        userId,
        contentId: session.contentId,
        sessionId,
        completed: true,
      },
    });

    res.status(201).json(progress);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar progresso' });
  }
});

router.get('/dashboard', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const enrolledContents = await prisma.content.findMany({
      where: {
        status: 'PUBLICADO',
        OR: [
          { submissions: { some: { studentId: userId } } },
          { progress: { some: { userId } } },
        ],
      },
      include: {
        discipline: { select: { id: true, name: true, code: true } },
        sessions: {
          select: { id: true },
        },
      },
    });

    const dashboard = await Promise.all(
      enrolledContents.map(async (content: any) => {
        const totalSessions = content.sessions.length;
        const completedSessions = await prisma.progress.count({
          where: {
            userId,
            contentId: content.id,
            completed: true,
          },
        });

        const percentage = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;

        return {
          contentId: content.id,
          title: content.title,
          category: content.category,
          discipline: content.discipline,
          totalSessions,
          completedSessions,
          percentage,
        };
      })
    );

    const totalPercentage = dashboard.length > 0
      ? Math.round(dashboard.reduce((sum, d) => sum + d.percentage, 0) / dashboard.length)
      : 0;

    res.json({
      totalContents: dashboard.length,
      aggregatePercentage: totalPercentage,
      contents: dashboard,
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao obter dashboard' });
  }
});

router.get('/all', authenticate, authorize('ADMIN', 'DOCENTE'), async (req: AuthRequest, res: Response) => {
  try {
    const where: any = {};
    if (req.user!.role === 'DOCENTE') {
      where.content = { authorId: req.user!.userId };
    }

    const progress = await prisma.progress.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        content: { select: { id: true, title: true } },
        session: { select: { id: true, title: true } },
      },
      orderBy: { viewedAt: 'desc' },
    });

    res.json(progress);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar progresso' });
  }
});

export default router;
