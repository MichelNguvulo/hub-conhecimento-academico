import { Request } from 'express';

export enum Role {
  ADMIN = 'ADMIN',
  DOCENTE = 'DOCENTE',
  ALUNO = 'ALUNO',
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

export interface AuthRequest extends Request {
  user?: JwtPayload;
  file?: Express.Multer.File;
}

export interface CreateContentDto {
  title: string;
  description?: string;
  category: string;
  tags?: string[];
  disciplineId: string;
}

export interface CreateSubmissionDto {
  contentId: string;
}

export interface ContentQuery {
  disciplineId?: string;
  category?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}
