import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';
import { AuthRequest } from '../types';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const disciplines = await prisma.discipline.findMany({
      include: {
        _count: { select: { contents: true } },
      },
      orderBy: { name: 'asc' },
    });

    res.json(disciplines);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar disciplinas' });
  }
});

router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const discipline = await prisma.discipline.findUnique({
      where: { id: req.params.id },
      include: {
        contents: {
          where: req.user!.role === 'ALUNO' ? { status: 'PUBLICADO' } : {},
          include: {
            _count: { select: { sessions: true, submissions: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!discipline) {
      return res.status(404).json({ error: 'Disciplina não encontrada' });
    }

    res.json(discipline);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao obter disciplina' });
  }
});

router.post('/', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { name, code, description, semester, year } = req.body;

    if (!name || !code) {
      return res.status(400).json({ error: 'Nome e código são obrigatórios' });
    }

    const existing = await prisma.discipline.findUnique({ where: { code } });
    if (existing) {
      return res.status(409).json({ error: 'Código de disciplina já existe' });
    }

    const discipline = await prisma.discipline.create({
      data: { name, code, description, semester, year },
    });

    res.status(201).json(discipline);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar disciplina' });
  }
});

router.put('/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { name, code, description, semester, year } = req.body;

    const discipline = await prisma.discipline.update({
      where: { id: req.params.id },
      data: {
        ...(name && { name }),
        ...(code && { code }),
        ...(description !== undefined && { description }),
        ...(semester && { semester }),
        ...(year && { year }),
      },
    });

    res.json(discipline);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar disciplina' });
  }
});

router.delete('/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    await prisma.discipline.delete({ where: { id: req.params.id } });
    res.json({ message: 'Disciplina eliminada com sucesso' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao eliminar disciplina' });
  }
});

router.get('/:id/students', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const discipline = await prisma.discipline.findUnique({ where: { id: req.params.id } });
    if (!discipline) {
      return res.status(404).json({ error: 'Disciplina não encontrada' });
    }

    const enrollments = await prisma.enrollment.findMany({
      where: { disciplineId: req.params.id },
      include: { student: { select: { id: true, name: true, email: true } } },
    });

    const enrolledStudents = enrollments.map(e => e.student);

    const contents = await prisma.content.findMany({
      where: { disciplineId: req.params.id },
      select: { id: true, title: true },
      orderBy: { createdAt: 'asc' },
    });

    const contentIds = contents.map(c => c.id);

    const submissions = await prisma.submission.findMany({
      where: { contentId: { in: contentIds } },
      select: {
        studentId: true,
        contentId: true,
        status: true,
        submittedAt: true,
        grade: true,
        feedback: true,
        evaluatedAt: true,
        files: { select: { originalName: true, mimeType: true, size: true, id: true } },
      },
    });

    const result = enrolledStudents.map(student => {
      const studentSubmissions = submissions.filter(s => s.studentId === student.id);
      const contentStatus = contents.map(content => {
        const sub = studentSubmissions.find(s => s.contentId === content.id);
        return {
          contentId: content.id,
          contentTitle: content.title,
          submitted: !!sub,
          submission: sub || null,
        };
      });
      return {
        ...student,
        submissions: studentSubmissions,
        contentStatus,
        totalContents: contentIds.length,
        submittedCount: studentSubmissions.length,
      };
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar alunos da disciplina' });
  }
});

router.post('/:id/enroll', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { studentIds } = req.body;
    if (!studentIds || !Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({ error: 'studentIds é obrigatório (array)' });
    }

    const discipline = await prisma.discipline.findUnique({ where: { id: req.params.id } });
    if (!discipline) {
      return res.status(404).json({ error: 'Disciplina não encontrada' });
    }

    const enrollments = await Promise.all(
      studentIds.map((studentId: string) =>
        prisma.enrollment.upsert({
          where: { studentId_disciplineId: { studentId, disciplineId: req.params.id } },
          update: {},
          create: { studentId, disciplineId: req.params.id },
        })
      )
    );

    res.status(201).json({ message: `${enrollments.length} aluno(s) inscrito(s)`, enrollments });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao inscrever alunos' });
  }
});

router.delete('/:id/enroll/:studentId', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    await prisma.enrollment.delete({
      where: { studentId_disciplineId: { studentId: req.params.studentId, disciplineId: req.params.id } },
    });
    res.json({ message: 'Aluno removido da disciplina' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao remover inscrição' });
  }
});

router.post('/:id/sessions', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { contentId, title, description, order } = req.body;

    if (!contentId || !title) {
      return res.status(400).json({ error: 'contentId e title são obrigatórios' });
    }

    const content = await prisma.content.findUnique({ where: { id: contentId } });
    if (!content) {
      return res.status(404).json({ error: 'Conteúdo não encontrado' });
    }

    if (req.user!.role === 'DOCENTE' && content.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão' });
    }

    const session = await prisma.session.create({
      data: {
        title,
        description,
        order: order || 0,
        contentId,
      },
    });

    res.status(201).json(session);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar sessão' });
  }
});

router.put('/sessions/:sessionId', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const session = await prisma.session.findUnique({
      where: { id: req.params.sessionId },
      include: { content: true },
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    if (req.user!.role === 'DOCENTE' && session.content.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão' });
    }

    const { title, description, order } = req.body;

    const updated = await prisma.session.update({
      where: { id: req.params.sessionId },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(order !== undefined && { order }),
      },
    });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar sessão' });
  }
});

router.delete('/sessions/:sessionId', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const session = await prisma.session.findUnique({
      where: { id: req.params.sessionId },
      include: { content: true },
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    if (req.user!.role === 'DOCENTE' && session.content.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão' });
    }

    await prisma.session.delete({ where: { id: req.params.sessionId } });
    res.json({ message: 'Sessão eliminada com sucesso' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao eliminar sessão' });
  }
});

export default router;
