export const validateEmail = (email: string): boolean => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
};

export const validatePassword = (password: string): string[] => {
  const errors: string[] = [];
  if (password.length < 8) errors.push('Password deve ter pelo menos 8 caracteres');
  if (!/[A-Z]/.test(password)) errors.push('Password deve conter pelo menos uma letra maiúscula');
  if (!/[a-z]/.test(password)) errors.push('Password deve conter pelo menos uma letra minúscula');
  if (!/[0-9]/.test(password)) errors.push('Password deve conter pelo menos um número');
  return errors;
};

export const validateContent = (data: any): string[] => {
  const errors: string[] = [];
  if (!data.title || data.title.trim().length < 3) errors.push('Título deve ter pelo menos 3 caracteres');
  if (!data.category || data.category.trim().length === 0) errors.push('Categoria é obrigatória');
  if (!data.disciplineId) errors.push('Disciplina é obrigatória');
  return errors;
};

export const sanitizeInput = (input: string): string => {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};
