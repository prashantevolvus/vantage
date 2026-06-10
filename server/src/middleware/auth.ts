import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";

export interface AuthedRequest extends Request {
  userId?: number;
}

export function signToken(userId: number): string {
  return jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: "30d" });
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Sign in to continue." });
  try {
    const payload = jwt.verify(token, config.jwtSecret) as { sub: number | string };
    req.userId = typeof payload.sub === "string" ? parseInt(payload.sub, 10) : payload.sub;
    if (!req.userId) throw new Error("bad sub");
    next();
  } catch {
    return res.status(401).json({ error: "Session expired. Sign in again." });
  }
}
