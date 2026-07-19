import { validateContent } from '../src/lib/validation';

describe('Content Validation', () => {
  it('should pass with valid data', () => {
    const errors = validateContent({
      title: 'Aula sobre Design Patterns',
      category: 'Teoria',
      disciplineId: '123',
    });
    expect(errors).toHaveLength(0);
  });

  it('should fail without title', () => {
    const errors = validateContent({
      category: 'Teoria',
      disciplineId: '123',
    });
    expect(errors.some(e => e.includes('Título'))).toBe(true);
  });

  it('should fail with short title', () => {
    const errors = validateContent({
      title: 'AB',
      category: 'Teoria',
      disciplineId: '123',
    });
    expect(errors.some(e => e.includes('3 caracteres'))).toBe(true);
  });

  it('should fail without category', () => {
    const errors = validateContent({
      title: 'Valid Title',
      disciplineId: '123',
    });
    expect(errors.some(e => e.includes('Categoria'))).toBe(true);
  });

  it('should fail without disciplineId', () => {
    const errors = validateContent({
      title: 'Valid Title',
      category: 'Teoria',
    });
    expect(errors.some(e => e.includes('Disciplina'))).toBe(true);
  });
});
