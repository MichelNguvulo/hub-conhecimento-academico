import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const adminPassword = await bcrypt.hash('Admin123!', 12);
  const docentePassword = await bcrypt.hash('Docente123!', 12);
  const alunoPassword = await bcrypt.hash('Aluno123!', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@edu.pt' },
    update: {},
    create: {
      email: 'admin@edu.pt',
      password: adminPassword,
      name: 'Administrador',
      role: 'ADMIN',
    },
  });

  const docente = await prisma.user.upsert({
    where: { email: 'docente@edu.pt' },
    update: {},
    create: {
      email: 'docente@edu.pt',
      password: docentePassword,
      name: 'Prof. João Silva',
      role: 'DOCENTE',
    },
  });

  const aluno = await prisma.user.upsert({
    where: { email: 'aluno@edu.pt' },
    update: {},
    create: {
      email: 'aluno@edu.pt',
      password: alunoPassword,
      name: 'Maria Santos',
      role: 'ALUNO',
    },
  });

  const disc1 = await prisma.discipline.upsert({
    where: { code: 'ENG-SW' },
    update: {},
    create: {
      name: 'Engenharia de Software',
      code: 'ENG-SW',
      description: 'Princípios e práticas de engenharia de software moderna',
      semester: 1,
      year: 2024,
    },
  });

  const disc2 = await prisma.discipline.upsert({
    where: { code: 'IA-2024' },
    update: {},
    create: {
      name: 'Inteligência Artificial',
      code: 'IA-2024',
      description: 'Fundamentos de IA e Machine Learning',
      semester: 1,
      year: 2024,
    },
  });

  const content1 = await prisma.content.create({
    data: {
      title: 'Introdução a Padrões de Design',
      description: 'Estudo dos principais padrões de design GoF',
      category: 'Teoria',
      tags: JSON.stringify(['design-patterns', 'gof', 'arquitetura']),
      status: 'PUBLICADO',
      disciplineId: disc1.id,
      authorId: docente.id,
      publishedAt: new Date(),
    },
  });

  const content2 = await prisma.content.create({
    data: {
      title: 'Redes Neuronais Artificiais',
      description: 'Fundamentos de redes neuronais e backpropagation',
      category: 'Prática',
      tags: JSON.stringify(['neural-networks', 'deep-learning', 'pytorch']),
      status: 'PUBLICADO',
      disciplineId: disc2.id,
      authorId: docente.id,
      publishedAt: new Date(),
    },
  });

  const session1 = await prisma.session.create({
    data: {
      title: 'Padrões Criacionais',
      description: 'Singleton, Factory, Builder',
      order: 1,
      contentId: content1.id,
      status: 'PUBLICADO',
    },
  });

  const session2 = await prisma.session.create({
    data: {
      title: 'Padrões Estruturais',
      description: 'Adapter, Decorator, Facade',
      order: 2,
      contentId: content1.id,
      status: 'PUBLICADO',
    },
  });

  const session3 = await prisma.session.create({
    data: {
      title: 'Perceptron e MLP',
      description: 'Introdução a redes feed-forward',
      order: 1,
      contentId: content2.id,
      status: 'PUBLICADO',
    },
  });

  await prisma.progress.create({
    data: {
      userId: aluno.id,
      contentId: content1.id,
      sessionId: session1.id,
      completed: true,
    },
  });

  console.log('✅ Seed concluído!');
  console.log('📧 Utilizadores criados:');
  console.log('   admin@edu.pt / Admin123! (ADMIN)');
  console.log('   docente@edu.pt / Docente123! (DOCENTE)');
  console.log('   aluno@edu.pt / Aluno123! (ALUNO)');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
