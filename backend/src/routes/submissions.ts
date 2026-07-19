import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/rbac';
import { generateReceiptHash } from '../lib/auth';
import { upload, calculateChecksum } from '../lib/storage';
import { AuthRequest } from '../types';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { v4 as uuid } from 'uuid';

const router = Router();

router.post('/', authenticate, authorize('ALUNO'), upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const { contentId } = req.body;

    if (!contentId) {
      return res.status(400).json({ error: 'contentId é obrigatório' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Ficheiro de submissão é obrigatório (PDF, DOCX, PPTX ou ZIP)' });
    }

    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/zip',
      'application/x-zip-compressed',
    ];

    if (!allowedMimes.includes(req.file.mimetype)) {
      return res.status(400).json({ error: `Tipo de ficheiro não permitido: ${req.file.mimetype}. Aceites: PDF, DOCX, PPTX, ZIP` });
    }

    const content = await prisma.content.findUnique({
      where: { id: contentId },
      include: { discipline: true },
    });

    if (!content) {
      return res.status(404).json({ error: 'Conteúdo não encontrado' });
    }

    if (content.status !== 'PUBLICADO') {
      return res.status(403).json({ error: 'Conteúdo não está disponível para submissão' });
    }

    const existing = await prisma.submission.findUnique({
      where: { contentId_studentId: { contentId, studentId: req.user!.userId } },
    });

    if (existing) {
      return res.status(409).json({ error: 'Já existe uma submissão para este conteúdo', submission: existing });
    }

    const checksum = await calculateChecksum(req.file.path);

    const receiptData = {
      submissionId: uuid(),
      contentId,
      contentTitle: content.title,
      disciplineCode: content.discipline.code,
      disciplineName: content.discipline.name,
      studentId: req.user!.userId,
      studentEmail: req.user!.email,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      fileMime: req.file.mimetype,
      fileChecksum: checksum,
      submittedAt: new Date().toISOString(),
      version: '1.0',
    };

    const receiptHash = generateReceiptHash(receiptData);

    const receiptDir = process.env.RECEIPT_DIR || './src/receipts';
    if (!fs.existsSync(receiptDir)) {
      fs.mkdirSync(receiptDir, { recursive: true });
    }

    const receiptPath = path.join(receiptDir, `${receiptData.submissionId}.pdf`);
    await generateReceiptPDF(receiptData, receiptHash, receiptPath);

    const submission = await prisma.submission.create({
      data: {
        id: receiptData.submissionId,
        contentId,
        studentId: req.user!.userId,
        receiptHash,
        receiptPath,
        receiptData: JSON.stringify(receiptData),
        files: {
          create: {
            originalName: req.file.originalname,
            storedName: req.file.filename,
            mimeType: req.file.mimetype,
            size: req.file.size,
            checksum,
          },
        },
      },
      include: {
        content: { select: { id: true, title: true, category: true } },
        student: { select: { id: true, name: true, email: true } },
        files: true,
      },
    });

    res.status(201).json({ submission, receiptHash });
  } catch (error) {
    console.error('Submission error:', error);
    res.status(500).json({ error: 'Erro ao criar submissão' });
  }
});

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const where: any = {};

    if (req.user!.role === 'ALUNO') {
      where.studentId = req.user!.userId;
    }

    if (req.query.contentId) {
      where.contentId = req.query.contentId as string;
    }

    const submissions = await prisma.submission.findMany({
      where,
      include: {
        content: { select: { id: true, title: true, category: true } },
        student: { select: { id: true, name: true, email: true } },
        files: true,
      },
      orderBy: { submittedAt: 'desc' },
    });

    res.json(submissions);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar submissões' });
  }
});

router.get('/:id/file', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const submission = await prisma.submission.findUnique({
      where: { id: req.params.id },
      include: { files: true },
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submissão não encontrada' });
    }

    if (req.user!.role === 'ALUNO' && submission.studentId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão' });
    }

    if (!submission.files || submission.files.length === 0) {
      return res.status(404).json({ error: 'Nenhum ficheiro associado' });
    }

    const subFile = submission.files[0];
    const uploadDir = process.env.UPLOAD_DIR || './src/uploads';
    const filePath = path.join(uploadDir, subFile.storedName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Ficheiro não encontrado no disco' });
    }

    const disposition = req.query.download === '1'
      ? `attachment; filename="${encodeURIComponent(subFile.originalName)}"`
      : `inline; filename="${encodeURIComponent(subFile.originalName)}"`;

    res.setHeader('Content-Type', subFile.mimeType);
    res.setHeader('Content-Disposition', disposition);
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao obter ficheiro' });
  }
});

router.get('/:id/receipt', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const submission = await prisma.submission.findUnique({
      where: { id: req.params.id },
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submissão não encontrada' });
    }

    if (req.user!.role === 'ALUNO' && submission.studentId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão para aceder a esta submissão' });
    }

    if (!submission.receiptPath || !fs.existsSync(submission.receiptPath)) {
      return res.status(404).json({ error: 'Recibo não encontrado' });
    }

    const jsonData = JSON.parse(submission.receiptData);
    const receiptJson = {
      ...jsonData,
      receiptHash: submission.receiptHash,
      verified: true,
      algorithm: 'HMAC-SHA256',
    };

    if (req.query.format === 'json') {
      res.setHeader('Content-Disposition', `attachment; filename="recibo-${submission.id}.json"`);
      return res.json(receiptJson);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="recibo-${submission.id}.pdf"`);
    fs.createReadStream(submission.receiptPath).pipe(res);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao obter recibo' });
  }
});

router.patch('/:id/grade', authenticate, authorize('DOCENTE', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const submission = await prisma.submission.findUnique({
      where: { id: req.params.id },
      include: { content: true },
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submissão não encontrada' });
    }

    if (req.user!.role === 'DOCENTE' && submission.content.authorId !== req.user!.userId) {
      return res.status(403).json({ error: 'Sem permissão' });
    }

    const { grade, feedback } = req.body;

    if (grade !== undefined && (typeof grade !== 'number' || grade < 0 || grade > 20)) {
      return res.status(400).json({ error: 'Nota deve ser entre 0 e 20' });
    }

    const updated = await prisma.submission.update({
      where: { id: req.params.id },
      data: {
        ...(grade !== undefined && { grade }),
        ...(feedback !== undefined && { feedback }),
        evaluatedAt: new Date(),
        status: 'AVALIADO',
      },
      include: {
        content: { select: { id: true, title: true } },
        student: { select: { id: true, name: true, email: true } },
        files: true,
      },
    });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao avaliar submissão' });
  }
});

router.get('/:id/verify', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const submission = await prisma.submission.findUnique({
      where: { id: req.params.id },
    });

    if (!submission) {
      return res.status(404).json({ error: 'Submissão não encontrada' });
    }

    const receiptData = JSON.parse(submission.receiptData);
    const expectedHash = generateReceiptHash(receiptData);
    const isValid = expectedHash === submission.receiptHash;

    res.json({
      submissionId: submission.id,
      receiptHash: submission.receiptHash,
      isValid,
      submittedAt: submission.submittedAt,
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao verificar submissão' });
  }
});

async function generateReceiptPDF(data: any, hash: string, outputPath: string) {
  return new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    doc.fontSize(20).text('Recibo de Submissão', { align: 'center' });
    doc.moveDown();
    doc.fontSize(10).fillColor('#666').text('Plataforma Educativa', { align: 'center' });
    doc.moveDown(2);

    doc.fontSize(12).fillColor('#000');
    doc.text(`ID da Submissão: ${data.submissionId}`);
    doc.text(`Conteúdo: ${data.contentTitle}`);
    doc.text(`Disciplina: ${data.disciplineName} (${data.disciplineCode})`);
    doc.text(`Estudante: ${data.studentEmail}`);
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('#333');
    doc.text(`Ficheiro: ${data.fileName}`);
    doc.text(`Tamanho: ${(data.fileSize / 1024).toFixed(1)} KB`);
    doc.text(`Tipo: ${data.fileMime}`);
    doc.text(`Checksum: ${data.fileChecksum.substring(0, 32)}...`);
    doc.moveDown(0.5);
    doc.fontSize(12).fillColor('#000');
    doc.text(`Data de Submissão: ${new Date(data.submittedAt).toLocaleString('pt-PT')}`);
    doc.moveDown();

    doc.fontSize(9).fillColor('#444');
    doc.text(`Hash de Verificação (HMAC-SHA256):`, { underline: true });
    doc.fontSize(8).text(hash, { width: 400 });
    doc.moveDown();

    doc.fontSize(8).fillColor('#999');
    doc.text('Este documento serve como comprovativo de submissão. O hash permite verificar a integridade do recibo.');
    doc.text(`Versão: ${data.version} | Algoritmo: HMAC-SHA256`);

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

export default router;
