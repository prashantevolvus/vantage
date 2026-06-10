import { Router } from "express";
import { z } from "zod";
import { findUserById, updateUserSettings, UserRow } from "../db";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { config } from "../config";

const router = Router();
router.use(requireAuth);

function maskKey(key: string | null): string | null {
  if (!key) return null;
  return key.length <= 8 ? "••••" : `${key.slice(0, 6)}…${key.slice(-4)}`;
}

function toResponse(user: UserRow) {
  return {
    model: user.openrouter_model || "",
    defaultModel: config.openrouter.defaultModel,
    keyMasked: maskKey(user.openrouter_key),
    serverKeyConfigured: Boolean(config.openrouter.apiKey),
  };
}

router.get("/", async (req: AuthedRequest, res) => {
  const user = await findUserById(req.userId!);
  if (!user) return res.status(404).json({ error: "Account not found." });
  res.json(toResponse(user));
});

const updateSchema = z.object({
  model: z.string().max(200).optional(),
  // Empty string clears the key; undefined leaves it untouched.
  apiKey: z.string().max(300).optional(),
});

router.put("/", async (req: AuthedRequest, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
  const { model, apiKey } = parsed.data;

  const fields: { openrouter_model?: string | null; openrouter_key?: string | null } = {};
  if (model !== undefined) fields.openrouter_model = model.trim() || null;
  if (apiKey !== undefined) fields.openrouter_key = apiKey.trim() || null;

  const user = await updateUserSettings(req.userId!, fields);
  res.json(toResponse(user));
});

export default router;
