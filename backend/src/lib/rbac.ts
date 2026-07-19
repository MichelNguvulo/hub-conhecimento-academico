const permissions: Record<string, string[]> = {
  ADMIN: [
    'users:read', 'users:write', 'users:delete',
    'contents:read', 'contents:write', 'contents:delete',
    'submissions:read', 'submissions:write',
    'disciplines:read', 'disciplines:write', 'disciplines:delete',
    'progress:read',
    'files:upload', 'files:delete',
  ],
  DOCENTE: [
    'contents:read', 'contents:write', 'contents:delete',
    'submissions:read', 'submissions:write',
    'disciplines:read',
    'progress:read',
    'files:upload', 'files:delete',
  ],
  ALUNO: [
    'contents:read',
    'submissions:read', 'submissions:write',
    'disciplines:read',
    'progress:read', 'progress:write',
  ],
};

export const hasPermission = (role: string, permission: string): boolean => {
  return permissions[role]?.includes(permission) ?? false;
};

export const requireRole = (...roles: string[]) => {
  return (userRole: string): boolean => {
    return roles.includes(userRole);
  };
};
