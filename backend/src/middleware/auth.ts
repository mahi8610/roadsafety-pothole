import type { RequestHandler } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { AppError } from './errorHandler';

export type UserRole = 'driver' | 'authority' | 'admin';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  anonId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new AppError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header'));
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError(401, 'UNAUTHORIZED', 'Empty bearer token'));
      return;
    }

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired token'));
      return;
    }

    const { data: profile, error: profError } = await supabaseAdmin
      .from('profiles')
      .select('role, anon_id')
      .eq('id', data.user.id)
      .single();

    if (profError || !profile) {
      next(new AppError(401, 'UNAUTHORIZED', 'User profile not found'));
      return;
    }

    req.user = {
      id: data.user.id,
      role: profile.role as UserRole,
      anonId: profile.anon_id as string,
    };
    next();
  } catch (err) {
    next(err);
  }
};

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions'));
      return;
    }
    next();
  };
}
