import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().toLowerCase().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid color").optional(),
});

export const statusEnum = z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]);
export const priorityEnum = z.enum(["LOW", "MEDIUM", "HIGH"]);

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  status: statusEnum.optional(),
  priority: priorityEnum.optional(),
  dueDate: z.string().datetime({ offset: true }).optional().nullable(),
  categoryId: z.string().optional().nullable(),
  assigneeIds: z.array(z.string()).max(20).optional(),
});

export const taskUpdateSchema = taskSchema.partial();

/** Turn a zod error into a single readable message. */
export function firstError(err: z.ZodError) {
  return err.issues[0]?.message ?? "Invalid input";
}
