const http = require('http');

const BASE = 'http://localhost:3001/api';

let passed = 0;
let failed = 0;
let total = 0;

async function req(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE + path);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({ hostname: url.hostname, port: url.port, path: url.pathname + url.search, method, headers }, (res) => {
      let buf = '';
      res.on('data', d => buf += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); }
        catch { resolve({ status: res.statusCode, data: buf }); }
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

async function test(name, fn) {
  total++;
  try {
    await fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (e) {
    failed++;
    console.log(`  ❌ ${name}: ${e.message}`);
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

function assertEq(a, b, msg) {
  if (a !== b) throw new Error(msg || `Expected ${b}, got ${a}`);
}

// ═══════════════════════════════════════════════
// FLUXO 1: AUTH
// ═══════════════════════════════════════════════
async function testAuth() {
  console.log('\n━━━ FLUXO 1: AUTENTICAÇÃO ━━━');

  let alunoToken, docenteToken, adminToken;

  await test('Login aluno', async () => {
    const r = await req('POST', '/auth/login', { email: 'aluno@edu.pt', password: 'Aluno123!' });
    assertEq(r.status, 200);
    assertEq(r.data.user.role, 'ALUNO');
    assert(r.data.token, 'Token missing');
    alunoToken = r.data.token;
  });

  await test('Login docente', async () => {
    const r = await req('POST', '/auth/login', { email: 'docente@edu.pt', password: 'Docente123!' });
    assertEq(r.status, 200);
    assertEq(r.data.user.role, 'DOCENTE');
    docenteToken = r.data.token;
  });

  await test('Login admin', async () => {
    const r = await req('POST', '/auth/login', { email: 'admin@edu.pt', password: 'Admin123!' });
    assertEq(r.status, 200);
    assertEq(r.data.user.role, 'ADMIN');
    adminToken = r.data.token;
  });

  await test('GET /auth/me com token', async () => {
    const r = await req('GET', '/auth/me', null, alunoToken);
    assertEq(r.status, 200);
    assertEq(r.data.email, 'aluno@edu.pt');
  });

  await test('GET /auth/me sem token → 401', async () => {
    const r = await req('POST', '/auth/login', { email: 'x', password: 'x' });
    const r2 = await req('GET', '/auth/me');
    assertEq(r2.status, 401);
  });

  await test('Login com password errada → 401', async () => {
    const r = await req('POST', '/auth/login', { email: 'aluno@edu.pt', password: 'errada' });
    assertEq(r.status, 401);
  });

  await test('Login com email inexistente → 401', async () => {
    const r = await req('POST', '/auth/login', { email: 'naoexiste@test.com', password: 'x' });
    assertEq(r.status, 401);
  });

  await test('Registar novo aluno', async () => {
    const email = `test${Date.now()}@edu.pt`;
    const r = await req('POST', '/auth/register', { email, password: 'TestPass123!', name: 'Teste' });
    assertEq(r.status, 201);
    assertEq(r.data.user.role, 'ALUNO');
    assert(r.data.token);
  });

  await test('Registar email duplicado → 409', async () => {
    const r = await req('POST', '/auth/register', { email: 'aluno@edu.pt', password: 'TestPass123!', name: 'Dup' });
    assertEq(r.status, 409);
  });

  await test('Registar password fraca → 400', async () => {
    const r = await req('POST', '/auth/register', { email: 'weak@test.com', password: '123', name: 'Fraca' });
    assertEq(r.status, 400);
  });

  return { alunoToken, docenteToken, adminToken };
}

// ═══════════════════════════════════════════════
// FLUXO 2: DISCIPLINAS
// ═══════════════════════════════════════════════
async function testDisciplines(tokens) {
  console.log('\n━━━ FLUXO 2: DISCIPLINAS ━━━');

  let discId;

  await test('Listar disciplinas (aluno)', async () => {
    const r = await req('GET', '/disciplines', null, tokens.alunoToken);
    assertEq(r.status, 200);
    assert(r.data.length >= 2, `Expected >=2, got ${r.data.length}`);
    discId = r.data[0].id;
  });

  await test('Criar disciplina (admin)', async () => {
    const r = await req('POST', '/disciplines', { name: 'Teste Disc', code: `TEST-${Date.now()}`, description: 'Desc' }, tokens.adminToken);
    assertEq(r.status, 201);
    assert(r.data.id);
  });

  await test('Criar disciplina (aluno) → 403', async () => {
    const r = await req('POST', '/disciplines', { name: 'X', code: 'X' }, tokens.alunoToken);
    assertEq(r.status, 403);
  });

  await test('Criar disciplina (docente) → 403', async () => {
    const r = await req('POST', '/disciplines', { name: 'X', code: 'X2' }, tokens.docenteToken);
    assertEq(r.status, 403);
  });

  return { discId };
}

// ═══════════════════════════════════════════════
// FLUXO 3: CRUD CONTEÚDOS
// ═══════════════════════════════════════════════
async function testContentCRUD(tokens, discId) {
  console.log('\n━━━ FLUXO 3: CRUD CONTEÚDOS ━━━');

  let contentId;

  await test('Listar conteúdos (aluno vê só PUBLICADO)', async () => {
    const r = await req('GET', '/contents', null, tokens.alunoToken);
    assertEq(r.status, 200);
    assert(r.data.data.length > 0);
    r.data.data.forEach(c => assertEq(c.status, 'PUBLICADO'));
  });

  await test('Listar conteúdos (docente vê todos)', async () => {
    const r = await req('GET', '/contents', null, tokens.docenteToken);
    assertEq(r.status, 200);
    assert(r.data.data.length > 0);
  });

  await test('Criar conteúdo (docente)', async () => {
    const r = await req('POST', '/contents', {
      title: 'Conteúdo Teste E2E',
      description: 'Descrição teste',
      category: 'Teoria',
      disciplineId: discId,
      tags: ['teste', 'e2e'],
    }, tokens.docenteToken);
    assertEq(r.status, 201);
    assertEq(r.data.title, 'Conteúdo Teste E2E');
    assertEq(r.data.status, 'RASCUNHO');
    contentId = r.data.id;
  });

  await test('Criar conteúdo (aluno) → 403', async () => {
    const r = await req('POST', '/contents', { title: 'X', category: 'X', disciplineId: discId }, tokens.alunoToken);
    assertEq(r.status, 403);
  });

  await test('Criar conteúdo sem título → 400', async () => {
    const r = await req('POST', '/contents', { category: 'X', disciplineId: discId }, tokens.docenteToken);
    assertEq(r.status, 400);
  });

  await test('Criar conteúdo sem disciplina → 400', async () => {
    const r = await req('POST', '/contents', { title: 'Sem disc', category: 'X' }, tokens.docenteToken);
    assertEq(r.status, 400);
  });

  await test('Atualizar conteúdo (docente)', async () => {
    const r = await req('PUT', `/contents/${contentId}`, { title: 'Conteúdo Atualizado' }, tokens.docenteToken);
    assertEq(r.status, 200);
    assertEq(r.data.title, 'Conteúdo Atualizado');
  });

  await test('Publicar conteúdo (status → PUBLICADO)', async () => {
    const r = await req('PUT', `/contents/${contentId}`, { status: 'PUBLICADO' }, tokens.docenteToken);
    assertEq(r.status, 200);
    assertEq(r.data.status, 'PUBLICADO');
    assert(r.data.publishedAt, 'publishedAt should be set');
  });

  await test('Aluno vê conteúdo publicado', async () => {
    const r = await req('GET', `/contents/${contentId}`, null, tokens.alunoToken);
    assertEq(r.status, 200);
    assertEq(r.data.title, 'Conteúdo Atualizado');
  });

  await test('Aluno não vê conteúdo RASCUNHO via listagem', async () => {
    const r2 = await req('POST', '/contents', { title: 'Draft Only', category: 'X', disciplineId: discId }, tokens.docenteToken);
    const r = await req('GET', `/contents/${r2.data.id}`, null, tokens.alunoToken);
    assert(r.status === 403 || r.status === 404, `Expected 403/404, got ${r.status}`);
  });

  return { contentId };
}

// ═══════════════════════════════════════════════
// FLUXO 4: SESSÕES + UPLOAD + VISUALIZAÇÃO
// ═══════════════════════════════════════════════
async function testSessionsAndFiles(tokens, contentId) {
  console.log('\n━━━ FLUXO 4: SESSÕES + UPLOAD ━━━');

  let sessionId, fileId;

  await test('Criar sessão (docente)', async () => {
    const r = await req('POST', '/disciplines/x/sessions', {
      contentId,
      title: 'Sessão Teste E2E',
      description: 'Descrição da sessão',
      order: 1,
    }, tokens.docenteToken);
    assertEq(r.status, 201);
    assertEq(r.data.title, 'Sessão Teste E2E');
    sessionId = r.data.id;
  });

  await test('Criar sessão (aluno) → 403', async () => {
    const r = await req('POST', '/disciplines/x/sessions', { contentId, title: 'X' }, tokens.alunoToken);
    assertEq(r.status, 403);
  });

  await test('Upload ficheiro (docente)', async () => {
    // Create a dummy PDF-like file using multipart
    const boundary = '----TestBoundary' + Date.now();
    const pdfContent = '%PDF-1.4 fake content for testing';
    const body = [
      `--${boundary}`,
      `Content-Disposition: form-data; name="sessionId"`,
      '',
      sessionId,
      `--${boundary}`,
      `Content-Disposition: form-data; name="category"`,
      '',
      'MATERIAL_AULA',
      `--${boundary}`,
      `Content-Disposition: form-data; name="mandatory"`,
      '',
      'true',
      `--${boundary}`,
      `Content-Disposition: form-data; name="file"; filename="teste.pdf"`,
      'Content-Type: application/pdf',
      '',
      pdfContent,
      `--${boundary}--`,
    ].join('\r\n');

    const r = await new Promise((resolve, reject) => {
      const r = http.request(`${BASE}/files/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Authorization': `Bearer ${tokens.docenteToken}`,
        },
      }, (res) => {
        let buf = '';
        res.on('data', d => buf += d);
        res.on('end', () => {
          try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); }
          catch { resolve({ status: res.statusCode, data: buf }); }
        });
      });
      r.on('error', reject);
      r.write(body);
      r.end();
    });

    assertEq(r.status, 201);
    assert(r.data.id, 'File ID missing');
    fileId = r.data.id;
  });

  await test('Upload ficheiro (aluno) → 403', async () => {
    const boundary = '----TestBoundary' + Date.now();
    const body = [
      `--${boundary}`,
      `Content-Disposition: form-data; name="sessionId"`,
      '',
      sessionId,
      `--${boundary}`,
      `Content-Disposition: form-data; name="file"; filename="x.pdf"`,
      'Content-Type: application/pdf',
      '',
      'test',
      `--${boundary}--`,
    ].join('\r\n');

    const r = await new Promise((resolve, reject) => {
      const r = http.request(`${BASE}/files/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Authorization': `Bearer ${tokens.alunoToken}`,
        },
      }, (res) => {
        let buf = '';
        res.on('data', d => buf += d);
        res.on('end', () => {
          try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); }
          catch { resolve({ status: res.statusCode, data: buf }); }
        });
      });
      r.on('error', reject);
      r.write(body);
      r.end();
    });

    assertEq(r.status, 403);
  });

  await test('Ver conteúdo com sessões e ficheiros', async () => {
    const r = await req('GET', `/contents/${contentId}`, null, tokens.alunoToken);
    assertEq(r.status, 200);
    const sessions = r.data.sessions;
    assert(sessions.length > 0, 'No sessions');
    const targetSession = sessions.find(s => s.id === sessionId);
    assert(targetSession, 'Session not found');
    assert(targetSession.supportFiles.length > 0, 'No support files');
    assertEq(targetSession.supportFiles[0].mandatory, true);
  });

  await test('Download ficheiro', async () => {
    const r = await new Promise((resolve, reject) => {
      http.request(`${BASE}/files/${fileId}/download`, {
        headers: { 'Authorization': `Bearer ${tokens.alunoToken}` },
      }, (res) => {
        resolve({ status: res.statusCode, contentType: res.headers['content-type'] });
      }).on('error', reject).end();
    });
    assertEq(r.status, 200);
  });

  await test('Eliminar ficheiro (docente)', async () => {
    const r = await req('DELETE', `/files/${fileId}`, null, tokens.docenteToken);
    assertEq(r.status, 200);
  });

  return { sessionId, fileId };
}

// ═══════════════════════════════════════════════
// FLUXO 5: SUBMISSÃO + RECIBO
// ═══════════════════════════════════════════════
async function testSubmissions(tokens, contentId) {
  console.log('\n━━━ FLUXO 5: SUBMISSÃO + RECIBO ━━━');

  let submissionId;

  function multipartSubmit(cid, token, filename, mime) {
    const boundary = '----SubBoundary' + Date.now();
    const content = '%PDF-1.4 submission test file content';
    const body = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="contentId"',
      '',
      cid,
      `--${boundary}`,
      `Content-Disposition: form-data; name="file"; filename="${filename}"`,
      `Content-Type: ${mime}`,
      '',
      content,
      `--${boundary}--`,
    ].join('\r\n');

    return new Promise((resolve, reject) => {
      const r = http.request(`${BASE}/submissions`, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Authorization': `Bearer ${token}`,
        },
      }, (res) => {
        let buf = '';
        res.on('data', d => buf += d);
        res.on('end', () => { try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); } catch { resolve({ status: res.statusCode, data: buf }); } });
      });
      r.on('error', reject);
      r.write(body);
      r.end();
    });
  }

  await test('Submeter trabalho (aluno) com PDF', async () => {
    const r = await multipartSubmit(contentId, tokens.alunoToken, 'trabalho.pdf', 'application/pdf');
    assertEq(r.status, 201);
    assert(r.data.submission.id);
    assert(r.data.receiptHash, 'receiptHash missing');
    assert(r.data.receiptHash.length === 64, 'Hash should be 64 hex chars');
    assert(r.data.submission.files.length > 0, 'No files attached');
    assertEq(r.data.submission.files[0].originalName, 'trabalho.pdf');
    submissionId = r.data.submission.id;
  });

  await test('Submissão duplicada → 409', async () => {
    const r = await multipartSubmit(contentId, tokens.alunoToken, 'dup.pdf', 'application/pdf');
    assertEq(r.status, 409);
  });

  await test('Submeter (docente) → 403', async () => {
    const r = await multipartSubmit(contentId, tokens.docenteToken, 'x.pdf', 'application/pdf');
    assertEq(r.status, 403);
  });

  await test('Submeter sem ficheiro → 400', async () => {
    const boundary = '----EmptyBoundary' + Date.now();
    const body = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="contentId"',
      '',
      contentId,
      `--${boundary}--`,
    ].join('\r\n');
    const r = await new Promise((resolve, reject) => {
      const r = http.request(`${BASE}/submissions`, {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Authorization': `Bearer ${tokens.alunoToken}`,
        },
      }, (res) => {
        let buf = '';
        res.on('data', d => buf += d);
        res.on('end', () => { try { resolve({ status: res.statusCode, data: JSON.parse(buf) }); } catch { resolve({ status: res.statusCode, data: buf }); } });
      });
      r.on('error', reject);
      r.write(body);
      r.end();
    });
    assertEq(r.status, 400);
  });

  await test('Submeter tipo inválido → 415', async () => {
    const r = await multipartSubmit(contentId, tokens.alunoToken, ' malware.exe', 'application/x-msdownload');
    assert(r.status === 400 || r.status === 415, `Expected 400/415, got ${r.status}`);
  });

  await test('Listar submissões (aluno vê só as suas)', async () => {
    const r = await req('GET', '/submissions', null, tokens.alunoToken);
    assertEq(r.status, 200);
    assert(r.data.length > 0);
    r.data.forEach(s => assertEq(s.studentId, r.data[0].studentId));
  });

  await test('Verificar integridade do recibo → válido', async () => {
    const r = await req('GET', `/submissions/${submissionId}/verify`, null, tokens.alunoToken);
    assertEq(r.status, 200);
    assertEq(r.data.isValid, true);
  });

  await test('Descarregar recibo PDF', async () => {
    const r = await new Promise((resolve, reject) => {
      http.request(`${BASE}/submissions/${submissionId}/receipt?format=pdf`, {
        headers: { 'Authorization': `Bearer ${tokens.alunoToken}` },
      }, (res) => {
        let buf = '';
        res.on('data', d => buf += d);
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            contentType: res.headers['content-type'],
            contentDisposition: res.headers['content-disposition'],
            size: buf.length,
          });
        });
      }).on('error', reject).end();
    });
    assertEq(r.status, 200);
    assertEq(r.contentType, 'application/pdf');
    assert(r.contentDisposition.includes('recibo'), 'Missing disposition');
    assert(r.size > 100, `PDF too small: ${r.size} bytes`);
  });

  await test('Descarregar recibo JSON', async () => {
    const r = await req('GET', `/submissions/${submissionId}/receipt?format=json`, null, tokens.alunoToken);
    assertEq(r.status, 200);
    assert(r.data.receiptHash, 'Missing receiptHash in JSON');
    assertEq(r.data.verified, true);
    assertEq(r.data.algorithm, 'HMAC-SHA256');
    assert(r.data.submissionId, 'Missing submissionId');
    assert(r.data.contentTitle, 'Missing contentTitle');
  });

  await test('Aluno não vê submissão de outro aluno → 403', async () => {
    // Register a second aluno
    const r2 = await req('POST', '/auth/register', { email: `outro${Date.now()}@edu.pt`, password: 'OutroPass123!', name: 'Outro' });
    const r = await req('GET', `/submissions/${submissionId}/receipt?format=json`, null, r2.data.token);
    assertEq(r.status, 403);
  });

  return { submissionId };
}

// ═══════════════════════════════════════════════
// FLUXO 6: PROGRESSO + OBRIGATORIEDADE
// ═══════════════════════════════════════════════
async function testProgress(tokens, contentId) {
  console.log('\n━━━ FLUXO 6: PROGRESSO + OBRIGATORIEDADE ━━━');

  await test('Obter progresso do conteúdo', async () => {
    const r = await req('GET', `/progress/content/${contentId}`, null, tokens.alunoToken);
    assertEq(r.status, 200);
    assert(typeof r.data.percentage === 'number');
    assert(Array.isArray(r.data.sessions));
  });

  let sessionId;
  await test('Marcar sessão como concluída', async () => {
    const p = await req('GET', `/progress/content/${contentId}`, null, tokens.alunoToken);
    sessionId = p.data.sessions[0].sessionId;
    const r = await req('POST', `/progress/session/${sessionId}/complete`, null, tokens.alunoToken);
    assertEq(r.status, 201);
    assertEq(r.data.completed, true);
  });

  await test('Progresso atualizado após conclusão', async () => {
    const r = await req('GET', `/progress/content/${contentId}`, null, tokens.alunoToken);
    assert(r.data.completedSessions >= 1);
    assert(r.data.percentage > 0);
  });

  await test('Concluir sessão duas vezes → idempotente', async () => {
    const r = await req('POST', `/progress/session/${sessionId}/complete`, null, tokens.alunoToken);
    assertEq(r.status, 200);
    assertEq(r.data.completed, true);
  });

  await test('Dashboard agregado', async () => {
    const r = await req('GET', '/progress/dashboard', null, tokens.alunoToken);
    assertEq(r.status, 200);
    assert(typeof r.data.aggregatePercentage === 'number');
    assert(typeof r.data.totalContents === 'number');
    assert(Array.isArray(r.data.contents));
  });
}

// ═══════════════════════════════════════════════
// FLUXO 7: RBAC NEGATIVO
// ═══════════════════════════════════════════════
async function testRBAC(tokens) {
  console.log('\n━━━ FLUXO 7: RBAC NEGATIVO ━━━');

  await test('Aluno não pode listar utilizadores → 403', async () => {
    const r = await req('GET', '/auth/users', null, tokens.alunoToken);
    assertEq(r.status, 403);
  });

  await test('Aluno não pode eliminar disciplina → 403', async () => {
    const r = await req('DELETE', '/disciplines/anything', null, tokens.alunoToken);
    assertEq(r.status, 403);
  });

  await test('Docente não pode criar disciplina → 403', async () => {
    const r = await req('POST', '/disciplines', { name: 'X', code: 'X' }, tokens.docenteToken);
    assertEq(r.status, 403);
  });

  await test('Admin pode listar utilizadores', async () => {
    const r = await req('GET', '/auth/users', null, tokens.adminToken);
    assertEq(r.status, 200);
    assert(r.data.length >= 3);
  });

  await test('Request sem token → 401', async () => {
    const r = await req('GET', '/contents');
    assertEq(r.status, 401);
  });

  await test('Token inválido → 401', async () => {
    const r = await req('GET', '/contents', null, 'invalid-token-123');
    assertEq(r.status, 401);
  });
}

// ═══════════════════════════════════════════════
// FLUXO 8: HEALTH CHECK
// ═══════════════════════════════════════════════
async function testHealth() {
  console.log('\n━━━ FLUXO 8: HEALTH CHECK ━━━');
  await test('GET /health', async () => {
    const r = await req('GET', '/health'.replace('/api', ''));
    // health is at /api/health
    const r2 = await new Promise((resolve, reject) => {
      http.request(`${BASE}/health`, (res) => {
        let buf = '';
        res.on('data', d => buf += d);
        res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(buf) }));
      }).on('error', reject).end();
    });
    assertEq(r2.status, 200);
    assertEq(r2.data.status, 'ok');
  });
}

// ═══════════════════════════════════════════════
// FLUXO 9: DOCENTE - SESSÕES, LINKS, VISIBILIDADE
// ═══════════════════════════════════════════════
async function testDocenteFeatures(tokens, contentId) {
  console.log('\n━━━ FLUXO 9: DOCENTE - GESTÃO DE CONTEÚDO ━━━');

  let sessionId;
  await test('Criar sessão (docente)', async () => {
    const r = await req('POST', `/disciplines/any/sessions`, { contentId, title: 'Semana Teste', description: 'Módulo novo', order: 99 }, tokens.docenteToken);
    assertEq(r.status, 201);
    assert(r.data.id);
    sessionId = r.data.id;
  });

  await test('Atualizar sessão', async () => {
    const r = await req('PUT', `/disciplines/sessions/${sessionId}`, { title: 'Semana Teste Atualizada' }, tokens.docenteToken);
    assertEq(r.status, 200);
    assertEq(r.data.title, 'Semana Teste Atualizada');
  });

  await test('Criar link externo', async () => {
    const r = await req('POST', '/links', { sessionId, title: 'Vídeo Aula YouTube', url: 'https://www.youtube.com/watch?v=test123' }, tokens.docenteToken);
    assertEq(r.status, 201);
    assertEq(r.data.title, 'Vídeo Aula YouTube');
  });

  await test('Criar link URL inválida → 400', async () => {
    const r = await req('POST', '/links', { sessionId, title: 'Link Mau', url: 'nao-e-uma-url' }, tokens.docenteToken);
    assertEq(r.status, 400);
  });

  await test('Listar links da sessão', async () => {
    const r = await req('GET', `/links/session/${sessionId}`, null, tokens.docenteToken);
    assertEq(r.status, 200);
    assert(r.data.length > 0);
  });

  await test('Aluno não pode criar link → 403', async () => {
    const r = await req('POST', '/links', { sessionId, title: 'X', url: 'https://x.com' }, tokens.alunoToken);
    assertEq(r.status, 403);
  });

  await test('Toggle visibilidade de ficheiro', async () => {
    const contents = await req('GET', `/contents/${contentId}`, null, tokens.docenteToken);
    const files = contents.data.sessions?.[0]?.supportFiles;
    if (files && files.length > 0) {
      const fileId = files[0].id;
      const r = await req('PATCH', `/files/${fileId}/visibility`, { visible: false }, tokens.docenteToken);
      assertEq(r.status, 200);
      assertEq(r.data.visible, false);
      await req('PATCH', `/files/${fileId}/visibility`, { visible: true }, tokens.docenteToken);
    }
  });

  await test('Eliminar sessão', async () => {
    const r = await req('DELETE', `/disciplines/sessions/${sessionId}`, null, tokens.docenteToken);
    assertEq(r.status, 200);
  });
}

// ═══════════════════════════════════════════════
// FLUXO 10: NOTA + FEEDBACK
// ═══════════════════════════════════════════════
async function testGrading(tokens, contentId) {
  console.log('\n━━━ FLUXO 10: NOTA + FEEDBACK ━━━');

  let submissions = await req('GET', `/submissions?contentId=${contentId}`, null, tokens.docenteToken);
  if (submissions.data.length === 0) return;

  const subId = submissions.data[0].id;

  await test('Avaliar submissão (nota + feedback)', async () => {
    const r = await req('PATCH', `/submissions/${subId}/grade`, { grade: 16, feedback: 'Bom trabalho!' }, tokens.docenteToken);
    assertEq(r.status, 200);
    assertEq(r.data.grade, 16);
    assertEq(r.data.feedback, 'Bom trabalho!');
    assertEq(r.data.status, 'AVALIADO');
  });

  await test('Nota fora do range → 400', async () => {
    const r = await req('PATCH', `/submissions/${subId}/grade`, { grade: 25 }, tokens.docenteToken);
    assertEq(r.status, 400);
  });

  await test('Aluno não pode avaliar → 403', async () => {
    const r = await req('PATCH', `/submissions/${subId}/grade`, { grade: 10 }, tokens.alunoToken);
    assertEq(r.status, 403);
  });
}

// ═══════════════════════════════════════════════
// FLUXO 11: ALUNOS POR DISCIPLINA
// ═══════════════════════════════════════════════
async function testStudentsByDiscipline(tokens, discId) {
  console.log('\n━━━ FLUXO 11: ALUNOS POR DISCIPLINA ━━━');

  await test('Listar alunos da disciplina (docente)', async () => {
    const r = await req('GET', `/disciplines/${discId}/students`, null, tokens.docenteToken);
    assertEq(r.status, 200);
    assert(Array.isArray(r.data));
  });

  await test('Aluno não pode listar alunos → 403', async () => {
    const r = await req('GET', `/disciplines/${discId}/students`, null, tokens.alunoToken);
    assertEq(r.status, 403);
  });
}

// ═══════════════════════════════════════════════
// RUN ALL
// ═══════════════════════════════════════════════
async function main() {
  console.log('╔══════════════════════════════════════╗');
  console.log('║   TESTES E2E - TODOS OS FLUXOS      ║');
  console.log('╚══════════════════════════════════════╝');

  await testHealth();
  const tokens = await testAuth();
  const { discId } = await testDisciplines(tokens);
  const { contentId } = await testContentCRUD(tokens, discId);
  await testSessionsAndFiles(tokens, contentId);
  const { submissionId } = await testSubmissions(tokens, contentId);
  await testProgress(tokens, contentId);
  await testRBAC(tokens);
  await testDocenteFeatures(tokens, contentId);
  await testGrading(tokens, contentId);
  await testStudentsByDiscipline(tokens, discId);

  console.log('\n╔══════════════════════════════════════╗');
  console.log(`║  RESULTADOS: ${passed}/${total} passaram, ${failed} falharam  `);
  console.log('╚══════════════════════════════════════╝');

  if (failed > 0) process.exit(1);
}

main().catch(e => { console.error('FATAL:', e); process.exit(1); });
