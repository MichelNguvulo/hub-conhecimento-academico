import { hashPassword, comparePassword, generateToken, verifyToken, generateReceiptHash } from '../src/lib/auth';
import { validateEmail, validatePassword, sanitizeInput } from '../src/lib/validation';
import { Role } from '../src/types';

describe('Auth Library', () => {
  describe('Password Hashing', () => {
    it('should hash a password', async () => {
      const hash = await hashPassword('TestPassword123');
      expect(hash).toBeDefined();
      expect(hash).not.toBe('TestPassword123');
      expect(hash.length).toBeGreaterThan(50);
    });

    it('should verify correct password', async () => {
      const hash = await hashPassword('TestPassword123');
      const valid = await comparePassword('TestPassword123', hash);
      expect(valid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const hash = await hashPassword('TestPassword123');
      const valid = await comparePassword('WrongPassword', hash);
      expect(valid).toBe(false);
    });
  });

  describe('JWT Token', () => {
    const payload = { userId: '123', email: 'test@test.com', role: Role.ALUNO };

    it('should generate a token', () => {
      const token = generateToken(payload);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);
    });

    it('should verify a valid token', () => {
      const token = generateToken(payload);
      const decoded = verifyToken(token);
      expect(decoded.userId).toBe(payload.userId);
      expect(decoded.email).toBe(payload.email);
      expect(decoded.role).toBe(payload.role);
    });

    it('should reject invalid token', () => {
      expect(() => verifyToken('invalid-token')).toThrow();
    });
  });

  describe('Receipt Hash', () => {
    it('should generate consistent hash', () => {
      const data = { id: '123', name: 'test' };
      const hash1 = generateReceiptHash(data);
      const hash2 = generateReceiptHash(data);
      expect(hash1).toBe(hash2);
    });

    it('should generate different hash for different data', () => {
      const hash1 = generateReceiptHash({ id: '123' });
      const hash2 = generateReceiptHash({ id: '456' });
      expect(hash1).not.toBe(hash2);
    });

    it('should be hex string', () => {
      const hash = generateReceiptHash({ test: true });
      expect(/^[a-f0-9]+$/i.test(hash)).toBe(true);
    });
  });
});

describe('Validation Library', () => {
  describe('Email Validation', () => {
    it('should accept valid email', () => {
      expect(validateEmail('user@example.com')).toBe(true);
    });

    it('should reject invalid email', () => {
      expect(validateEmail('invalid')).toBe(false);
      expect(validateEmail('user@')).toBe(false);
      expect(validateEmail('@example.com')).toBe(false);
    });
  });

  describe('Password Validation', () => {
    it('should accept strong password', () => {
      const errors = validatePassword('StrongPass1');
      expect(errors).toHaveLength(0);
    });

    it('should reject short password', () => {
      const errors = validatePassword('Ab1');
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(e => e.includes('8 caracteres'))).toBe(true);
    });

    it('should reject password without uppercase', () => {
      const errors = validatePassword('lowercase1');
      expect(errors.some(e => e.includes('maiúscula'))).toBe(true);
    });

    it('should reject password without number', () => {
      const errors = validatePassword('NoNumberHere');
      expect(errors.some(e => e.includes('número'))).toBe(true);
    });
  });

  describe('Input Sanitization', () => {
    it('should escape HTML tags', () => {
      const result = sanitizeInput('<script>alert("xss")</script>');
      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;script&gt;');
    });

    it('should escape quotes', () => {
      const result = sanitizeInput('Hello "World"');
      expect(result).toContain('&quot;');
    });
  });
});
