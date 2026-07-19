import { hasPermission, requireRole } from '../src/lib/rbac';
import { Role } from '../src/types';

describe('RBAC', () => {
  describe('hasPermission', () => {
    it('admin should have all permissions', () => {
      expect(hasPermission(Role.ADMIN, 'contents:write')).toBe(true);
      expect(hasPermission(Role.ADMIN, 'users:delete')).toBe(true);
      expect(hasPermission(Role.ADMIN, 'submissions:read')).toBe(true);
    });

    it('docente should have content permissions', () => {
      expect(hasPermission(Role.DOCENTE, 'contents:write')).toBe(true);
      expect(hasPermission(Role.DOCENTE, 'files:upload')).toBe(true);
      expect(hasPermission(Role.DOCENTE, 'users:delete')).toBe(false);
    });

    it('aluno should have limited permissions', () => {
      expect(hasPermission(Role.ALUNO, 'contents:read')).toBe(true);
      expect(hasPermission(Role.ALUNO, 'submissions:write')).toBe(true);
      expect(hasPermission(Role.ALUNO, 'contents:write')).toBe(false);
      expect(hasPermission(Role.ALUNO, 'files:upload')).toBe(false);
    });
  });

  describe('requireRole', () => {
    it('should return true for allowed role', () => {
      const check = requireRole(Role.DOCENTE, Role.ADMIN);
      expect(check(Role.DOCENTE)).toBe(true);
      expect(check(Role.ADMIN)).toBe(true);
    });

    it('should return false for disallowed role', () => {
      const check = requireRole(Role.DOCENTE, Role.ADMIN);
      expect(check(Role.ALUNO)).toBe(false);
    });
  });
});
