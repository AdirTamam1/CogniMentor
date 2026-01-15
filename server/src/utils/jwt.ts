import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET || 'change_me';

export function signToken(payload: object, opts?: jwt.SignOptions) {
  return jwt.sign(payload, SECRET, { expiresIn: '1h', ...(opts || {}) });
}

export function verifyToken<T = any>(token: string): T {
  return jwt.verify(token, SECRET) as T;
}
