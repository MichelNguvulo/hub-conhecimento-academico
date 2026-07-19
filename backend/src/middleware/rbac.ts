import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';

export const authorize = (...allowedRoles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autenticado' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Sem permissão para este recurso',
        required: allowedRoles,
        current: req.user.role,
      });
    }

    next();
  };
};
