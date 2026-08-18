import { z } from "zod";

export const conditionEnum = z.enum(["brand_new", "lightly_used", "fair"]);

export const registerSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(9),
  email: z.string().email().optional().or(z.literal("")),
  password: z.string().min(8),
  city: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export const loginSchema = z.object({
  identifier: z.string().min(3, "Enter your phone or email"),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const listingSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  price: z.coerce.number().positive(),
  condition: conditionEnum,
  category_id: z.string().uuid(),
  city: z.string().min(2),
  neighborhood: z.string().optional(),
});
export type ListingInput = z.infer<typeof listingSchema>;