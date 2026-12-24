import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';
import { forbidden, unauthorized } from '../utils/AppError.js';
import { ROLE_HIERARCHY, UserRole } from '../types/index.js';
import { User } from '../models/index.js';

export const extractToken = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies?.campus360_token) {
    return String(req.cookies.campus360_token);
  }
  return null;
};

export const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(unauthorized('Authentication token is missing'));
    }
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.userId).select('isActive institutionId departmentId role email');
    if (!user || !user.isActive) {
      return next(unauthorized('Account is inactive or no longer exists'));
    }

    req.user = {
      userId: user._id.toString(),
      institutionId: user.institutionId.toString(),
      departmentId: user.departmentId?.toString(),
      role: user.role,
      email: user.email,
    };
    next();
  } catch {
    next(unauthorized('Invalid or expired authentication token'));
  }
};

export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(forbidden('Insufficient role permissions for this operation'));
    }
    next();
  };
};

export const requireMinRole = (minRole: UserRole) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(unauthorized());
    }
    if (ROLE_HIERARCHY[req.user.role] < ROLE_HIERARCHY[minRole]) {
      return next(forbidden(`Requires ${minRole} privileges or higher`));
    }
    next();
  };
};

export const isAdminRole = (role: UserRole) =>
  role === 'ADMIN' || role === 'SUPER_ADMIN' || role === 'DEPARTMENT_ADMIN';
