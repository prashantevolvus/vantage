import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { createUser, findUserByEmail, findUserById } from "../db";
import { signToken, requireAuth, AuthedRequest } from "../middleware/auth";

const router = Router();

const credsSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Password needs at least 8 characters."),
});

router.post("/register", async (req, res) => {
  const parsed = credsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
  const { email, password } = parsed.data;

  const existing = await findUserByEmail(email.toLowerCase());
  if (existing) return res.status(409).json({ error: "An account with this email already exists." });

  const user = await createUser(email.toLowerCase(), await bcrypt.hash(password, 10));
  res.json({ token: signToken(user.id), email: user.email });
});

router.post("/login", async (req, res) => {
  const parsed = credsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
  const { email, password } = parsed.data;

  const user = await findUserByEmail(email.toLowerCase());
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }
  res.json({ token: signToken(user.id), email: user.email });
});

router.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  const user = await findUserById(req.userId!);
  if (!user) return res.status(404).json({ error: "Account not found." });
  res.json({ email: user.email });
});

export default router;
