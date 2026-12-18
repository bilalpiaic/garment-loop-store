import { z } from "zod";
import { cardDemoAllowed } from "@/lib/card-demo";

const MAX_ITEMS = 50;
const MAX_QTY = 99;
const MAX_TEXT = 200;
const MAX_ADDRESS = 500;
const MAX_NOTES = 1_000;

export const checkoutSchema = z
  .object({
    fullName: z.string().trim().min(3, "Enter your full name.").max(MAX_TEXT),
    email: z.string().trim().email("Enter a valid email.").max(MAX_TEXT),
    phone: z
      .string()
      .trim()
      .min(10, "Enter a valid phone number.")
      .max(32)
      .regex(/^[+\d\s()-]{10,20}$/, "Enter a valid phone number."),
    country: z.string().min(2).max(8),
    city: z.string().trim().min(2, "Enter your city.").max(MAX_TEXT),
    area: z.string().trim().min(2, "Enter your area or locality.").max(MAX_TEXT),
    address: z.string().trim().min(8, "Enter a street address.").max(MAX_ADDRESS),
    postalCode: z.string().trim().max(32).optional(),
    notes: z.string().max(MAX_NOTES).optional(),
    paymentMethod: z.enum(["cod", "bank_transfer", "card_demo", "stripe"]),
    shippingMethodId: z.string().min(1, "Choose a shipping option.").max(191),
    currency: z.enum(["PKR", "USD"]),
    discountCode: z.string().trim().max(64).optional(),
    /** Client UUID — duplicate submits with the same key reuse the first order. */
    idempotencyKey: z
      .string()
      .trim()
      .min(8)
      .max(128)
      .regex(/^[A-Za-z0-9._:-]+$/)
      .optional(),
    items: z
      .array(
        z.object({
          variantId: z.string().min(1).max(191),
          quantity: z.number().int().min(1).max(MAX_QTY),
        }),
      )
      .min(1, "Your cart is empty.")
      .max(MAX_ITEMS, `Cart cannot exceed ${MAX_ITEMS} line items.`),
  })
  .superRefine((data, ctx) => {
    if (data.paymentMethod === "cod" && data.country !== "PK") {
      ctx.addIssue({
        code: "custom",
        path: ["paymentMethod"],
        message: "Cash on delivery is available in Pakistan only.",
      });
    }
    if (data.paymentMethod === "card_demo" && !cardDemoAllowed()) {
      ctx.addIssue({
        code: "custom",
        path: ["paymentMethod"],
        message: "Card demo checkout is disabled in production.",
      });
    }
  });

export type CheckoutInput = z.infer<typeof checkoutSchema>;
