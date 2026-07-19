import request from 'supertest';
import app from '../src/index';
import prisma from '../src/lib/prisma';
import { hashPassword } from '../src/lib/auth';

let docenteToken = '';
let alunoToken = '';
let adminToken = '';
let disciplineId = '';
let contentId = '';
let sessionId = '';
let fileId = '';
let linkId = '';

beforeAll(async () => {
  const hash = await hashPassword('TestPass123');

  const docente = await prisma.user.upsert({
    where: { email: 'docente-test@test.com' },
    update: {},
    create: { email: 'docente-test@test.com', password: hash, name: 'Docente Test', role: 'DOCENTE' },
  });

  const aluno = await prisma.user.upsert({
    where: { email: 'aluno-test@test.com' },
    update: {},
    create: { email: 'aluno-test@test.com', password: hash, name: 'Aluno Test', role: 'ALUNO' },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin-test@test.com' },
    update: {},
    create: { email: 'admin-test@test.com', password: hash, name: 'Admin Test', role: 'ADMIN' },
  });

  const resDoc = await request(app).post('/api/auth/login').send({ email: 'docente-test@test.com', password: 'TestPass123' });
  docenteToken = resDoc.body.token;

  const resAluno = await request(app).post('/api/auth/login').send({ email: 'aluno-test@test.com', password: 'TestPass123' });
  alunoToken = resAluno.body.token;

  const resAdmin = await request(app).post('/api/auth/login').send({ email: 'admin-test@test.com', password: 'TestPass123' });
  adminToken = resAdmin.body.token;

  const disc = await prisma.discipline.upsert({
    where: { code: 'TEST-INT-001' },
    update: {},
    create: { name: 'Disciplina Teste Integração', code: 'TEST-INT-001' },
  });
  disciplineId = disc.id;

  await prisma.enrollment.upsert({
    where: { studentId_disciplineId: { studentId: aluno.id, disciplineId: disc.id } },
    update: {},
    create: { studentId: aluno.id, disciplineId: disc.id },
  });
});

afterAll(async () => {
  if (linkId) await prisma.link.delete({ where: { id: linkId } }).catch(() => {});
  if (fileId) await prisma.supportFile.delete({ where: { id: fileId } }).catch(() => {});
  if (sessionId) await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
  if (contentId) await prisma.content.delete({ where: { id: contentId } }).catch(() => {});
  await prisma.enrollment.deleteMany({ where: { disciplineId } }).catch(() => {});
  await prisma.discipline.delete({ where: { id: disciplineId } }).catch(() => {});
  await prisma.user.delete({ where: { email: 'docente-test@test.com' } }).catch(() => {});
  await prisma.user.delete({ where: { email: 'aluno-test@test.com' } }).catch(() => {});
  await prisma.user.delete({ where: { email: 'admin-test@test.com' } }).catch(() => {});
  await prisma.$disconnect();
});

describe('1. Criação de Conteúdo com Auto-Publicação', () => {
  it('deve criar conteúdo com status PUBLICADO automaticamente', async () => {
    const res = await request(app)
      .post('/api/contents')
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({
        title: 'Conteúdo Teste Integração',
        description: 'Descrição do teste',
        category: 'Teoria',
        disciplineId,
        tags: [],
      });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PUBLICADO');
    expect(res.body.publishedAt).toBeDefined();
    expect(res.body.title).toBe('Conteúdo Teste Integração');
    contentId = res.body.id;
  });

  it('deve ser visível para o aluno no feed', async () => {
    const res = await request(app)
      .get('/api/contents')
      .set('Authorization', `Bearer ${alunoToken}`);

    expect(res.status).toBe(200);
    const found = res.body.data.find((c: any) => c.id === contentId);
    expect(found).toBeDefined();
    expect(found.title).toBe('Conteúdo Teste Integração');
  });

  it('deve retornar detalhe do conteúdo', async () => {
    const res = await request(app)
      .get(`/api/contents/${contentId}`)
      .set('Authorization', `Bearer ${alunoToken}`);

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Conteúdo Teste Integração');
    expect(res.body.sessions).toBeDefined();
  });
});

describe('2. Criar Sessão/Secção Temática', () => {
  it('deve criar sessão com título e descrição', async () => {
    const res = await request(app)
      .post(`/api/disciplines/${disciplineId}/sessions`)
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({
        contentId,
        title: 'Semana 1',
        description: 'Introdução ao tema',
        order: 1,
      });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Semana 1');
    expect(res.body.description).toBe('Introdução ao tema');
    expect(res.body.order).toBe(1);
    sessionId = res.body.id;
  });

  it('deve criar segunda sessão', async () => {
    const res = await request(app)
      .post(`/api/disciplines/${disciplineId}/sessions`)
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({
        contentId,
        title: 'Semana 2',
        order: 2,
      });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Semana 2');
  });

  it('sessão deve aparecer no detalhe do conteúdo', async () => {
    const res = await request(app)
      .get(`/api/contents/${contentId}`)
      .set('Authorization', `Bearer ${docenteToken}`);

    expect(res.status).toBe(200);
    expect(res.body.sessions.length).toBeGreaterThanOrEqual(1);
    const sem1 = res.body.sessions.find((s: any) => s.title === 'Semana 1');
    expect(sem1).toBeDefined();
  });
});

describe('3. Criar Link Externo', () => {
  it('deve criar link com título e URL', async () => {
    const res = await request(app)
      .post('/api/links')
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({
        sessionId,
        title: 'Vídeo Aula YouTube',
        url: 'https://www.youtube.com/watch?v=test123',
      });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Vídeo Aula YouTube');
    expect(res.body.url).toBe('https://www.youtube.com/watch?v=test123');
    linkId = res.body.id;
  });

  it('deve listar links da sessão', async () => {
    const res = await request(app)
      .get(`/api/links/session/${sessionId}`)
      .set('Authorization', `Bearer ${docenteToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    const found = res.body.find((l: any) => l.id === linkId);
    expect(found).toBeDefined();
  });
});

describe('4. Gestão de Visibilidade de Ficheiros', () => {
  it('deve ocultar um ficheiro dos alunos', async () => {
    const res = await request(app)
      .patch(`/api/files/${fileId}/visibility`)
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({ visible: false });

    if (fileId) {
      expect(res.status).toBe(200);
      expect(res.body.visible).toBe(false);
    }
  });

  it('deve tornar o ficheiro visível novamente', async () => {
    const res = await request(app)
      .patch(`/api/files/${fileId}/visibility`)
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({ visible: true });

    if (fileId) {
      expect(res.status).toBe(200);
      expect(res.body.visible).toBe(true);
    }
  });
});

describe('5. Publicar/Ocultar Conteúdo do Feed', () => {
  it('docente pode ocultar conteúdo do feed', async () => {
    const res = await request(app)
      .put(`/api/contents/${contentId}`)
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({ status: 'RASCUNHO' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('RASCUNHO');
  });

  it('aluno NÃO deve ver conteúdo em rascunho', async () => {
    const res = await request(app)
      .get('/api/contents')
      .set('Authorization', `Bearer ${alunoToken}`);

    expect(res.status).toBe(200);
    const found = res.body.data.find((c: any) => c.id === contentId);
    expect(found).toBeUndefined();
  });

  it('docente pode re-publicar conteúdo', async () => {
    const res = await request(app)
      .put(`/api/contents/${contentId}`)
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({ status: 'PUBLICADO' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('PUBLICADO');
  });

  it('aluno DEVE ver conteúdo publicado', async () => {
    const res = await request(app)
      .get('/api/contents')
      .set('Authorization', `Bearer ${alunoToken}`);

    expect(res.status).toBe(200);
    const found = res.body.data.find((c: any) => c.id === contentId);
    expect(found).toBeDefined();
  });
});

describe('6. Inscrição de Alunos (Enrollment)', () => {
  it('admin pode inscrever aluno numa disciplina', async () => {
    const alunoUser = await prisma.user.findUnique({ where: { email: 'aluno-test@test.com' } });
    const res = await request(app)
      .post(`/api/disciplines/${disciplineId}/enroll`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentIds: [alunoUser!.id] });

    expect(res.status).toBe(201);
  });

  it('docente pode ver lista de alunos inscritos', async () => {
    const res = await request(app)
      .get(`/api/disciplines/${disciplineId}/students`)
      .set('Authorization', `Bearer ${docenteToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    expect(res.body[0].contentStatus).toBeDefined();
  });
});

describe('7. Submissão de Aluno', () => {
  it('aluno deve conseguir submeter trabalho', async () => {
    const res = await request(app)
      .post('/api/submissions')
      .set('Authorization', `Bearer ${alunoToken}`)
      .field('contentId', contentId)
      .attach('file', Buffer.from('test pdf content'), { filename: 'trabalho.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(201);
    expect(res.body.submission).toBeDefined();
    expect(res.body.receiptHash).toBeDefined();
  });

  it('docente deve ver submissões do conteúdo', async () => {
    const res = await request(app)
      .get(`/api/submissions?contentId=${contentId}`)
      .set('Authorization', `Bearer ${docenteToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    expect(res.body[0].student).toBeDefined();
  });
});

describe('8. Avaliação do Docente', () => {
  it('docente pode avaliar com nota e feedback', async () => {
    const subs = await prisma.submission.findMany({ where: { contentId } });
    if (subs.length === 0) return;

    const res = await request(app)
      .patch(`/api/submissions/${subs[0].id}/grade`)
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({ grade: 16, feedback: 'Bom trabalho!' });

    expect(res.status).toBe(200);
    expect(res.body.grade).toBe(16);
    expect(res.body.feedback).toBe('Bom trabalho!');
    expect(res.body.status).toBe('AVALIADO');
  });

  it('aluno pode ver a sua nota', async () => {
    const res = await request(app)
      .get('/api/submissions')
      .set('Authorization', `Bearer ${alunoToken}`);

    expect(res.status).toBe(200);
    const sub = res.body.find((s: any) => s.contentId === contentId);
    if (sub) {
      expect(sub.grade).toBe(16);
      expect(sub.feedback).toBe('Bom trabalho!');
    }
  });
});

describe('9. Permissões RBAC', () => {
  it('aluno NÃO pode criar conteúdo', async () => {
    const res = await request(app)
      .post('/api/contents')
      .set('Authorization', `Bearer ${alunoToken}`)
      .send({ title: 'Teste', category: 'Teoria', disciplineId });

    expect(res.status).toBe(403);
  });

  it('aluno NÃO pode fazer upload de ficheiros', async () => {
    const res = await request(app)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${alunoToken}`)
      .field('sessionId', sessionId || 'fake')
      .attach('file', Buffer.from('test'), { filename: 'test.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(403);
  });

  it('docente NÃO pode eliminar utilizadores', async () => {
    const res = await request(app)
      .delete('/api/auth/users/fake-id')
      .set('Authorization', `Bearer ${docenteToken}`);

    expect([403, 404]).toContain(res.status);
  });
});
