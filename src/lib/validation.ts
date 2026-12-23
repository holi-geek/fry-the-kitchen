import { z } from "zod";

export const localeSchema = z.enum(["fr", "en"]);

export const cartItemInputSchema = z.object({
  menuItemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(50),
  note: z.string().trim().max(240).optional().default(""),
});

export const createOrderSchema = z.object({
  locale: localeSchema.default("fr"),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(7).max(30),
  deliveryAddress: z.string().trim().min(4).max(240),
  deliveryLandmark: z.string().trim().max(160).optional().default(""),
  deliveryZoneId: z.string().uuid().optional(),
  customerNote: z.string().trim().max(400).optional().default(""),
  paymentMethod: z.string().trim().max(60).optional(),
  items: z.array(cartItemInputSchema).min(1).max(30),
});

export const orderLookupSchema = z.object({
  orderRef: z.string().trim().min(4).max(32),
  phone: z.string().trim().min(7).max(30),
});

export const adminOrderStatusSchema = z.object({
  status: z.enum([
    "pending_confirmation",
    "confirmed",
    "preparing",
    "out_for_delivery",
    "delivered",
    "cancelled",
  ]),
  reason: z.string().trim().max(240).optional().default(""),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
