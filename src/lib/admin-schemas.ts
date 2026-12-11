import { z } from "zod";
import { isProductImageSrc } from "@/lib/product-images";

const imageSrcSchema = z
  .string()
  .trim()
  .refine(isProductImageSrc, "Upload a JPG/PNG image or paste a valid http(s) URL.");

export const productSchema = z.object({
  id: z.string().min(1, "Product id is required."),
  slug: z.string().trim().min(1, "Slug is required."),
  title: z.string().trim().min(2, "Title must be at least 2 characters."),
  subtitle: z.string().trim().min(2, "Subtitle must be at least 2 characters."),
  description: z.string().trim().min(8, "Description must be at least 8 characters."),
  features: z.array(z.string()),
  specs: z.array(z.object({ label: z.string(), value: z.string() })),
  category: z.string().min(1, "Category is required."),
  collections: z.array(z.string()),
  images: z
    .array(
      z.object({
        src: imageSrcSchema,
        alt: z.string().trim().min(1, "Add alt text for each image."),
      }),
    )
    .min(1, "Add at least one image."),
  variants: z
    .array(
      z.object({
        id: z.string().min(1, "Variant id is required."),
        sku: z.string().trim().min(1, "SKU is required for each variant."),
        color: z.string().trim().min(1, "Colour name can’t be empty (Variants table)."),
        colorHex: z.string().trim().min(4, "Colour hex must look like #111111."),
        size: z.string().trim().min(1, "Size can’t be empty (Variants table)."),
        pricePkr: z.number().int().positive(),
        salePricePkr: z.number().int().positive().optional(),
        stock: z.number().int().min(0),
        images: z
          .array(
            z.object({
              src: imageSrcSchema,
              alt: z.string().trim().min(1, "Add alt text for each colour image."),
            }),
          )
          .max(12)
          .optional(),
      }),
    )
    .min(1, "Add at least one variant."),
  featured: z.boolean().optional(),
  isNew: z.boolean().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

export const categorySchema = z.object({
  slug: z.string().min(1),
  name: z.string().trim().min(2),
  description: z.string().trim().min(4),
  image: imageSrcSchema,
  /** When set, rename this slug and migrate product references. */
  previousSlug: z.string().min(1).optional(),
});

export const collectionSchema = categorySchema;

export const discountSchema = z.object({
  id: z.string().optional(),
  code: z.string().trim().min(3),
  description: z.string().trim().min(2),
  type: z.enum(["percentage", "fixed"]),
  value: z.number().positive(),
  minOrderPkr: z.number().int().min(0).optional(),
  usageLimit: z.number().int().positive().optional(),
  expiresAt: z.string().optional(),
  active: z.boolean(),
});

export const inventorySchema = z
  .object({
    variantId: z.string().min(1),
    change: z.number().int().optional(),
    setStock: z.number().int().min(0).optional(),
    reason: z.string().trim().optional(),
    warehouseId: z.string().trim().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.setStock === undefined && (value.change === undefined || value.change === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide a non-zero change or an absolute stock value.",
        path: ["change"],
      });
    }
  });

export const orderPatchSchema = z.object({
  status: z
    .enum([
      "pending",
      "confirmed",
      "processing",
      "packed",
      "shipped",
      "delivered",
      "cancelled",
      "returned",
    ])
    .optional(),
  paymentStatus: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
  trackingNumber: z.string().optional(),
  courier: z.string().optional(),
  notes: z.string().optional(),
});

export const adminUserSchema = z.object({
  id: z.string().optional(),
  email: z.string().trim().email(),
  name: z.string().trim().min(2),
  role: z.enum(["owner", "admin", "staff"]),
  password: z.string().min(8).optional(),
  active: z.boolean().optional(),
});

export const customerPatchSchema = z.object({
  id: z.string().min(1),
  fullName: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().min(6).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

export const productBulkSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  status: z.enum(["draft", "published", "archived"]),
});

export const orderBulkSchema = z.object({
  orderNumbers: z.array(z.string().min(1)).min(1),
  status: z.enum([
    "pending",
    "confirmed",
    "processing",
    "packed",
    "shipped",
    "delivered",
    "cancelled",
    "returned",
  ]),
});

export const collectionAssignSchema = z.object({
  slug: z.string().min(1),
  productIds: z.array(z.string().min(1)),
});

export const warehouseSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(2),
  city: z.string().trim().optional(),
  country: z.string().trim().optional(),
});

export const storefrontLinkSchema = z.object({
  label: z.string().trim().min(1).max(80),
  href: z.string().trim().min(1).max(400),
});

export const storefrontFooterColumnSchema = z.object({
  title: z.string().trim().min(1).max(80),
  links: z.array(storefrontLinkSchema).max(30),
});

export const storefrontChromeSchema = z.object({
  siteName: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(160),
  announcement: z.string().trim().max(240),
  navbarLinks: z.array(storefrontLinkSchema).max(20),
  navbarCategorySlugs: z.array(z.string().trim().min(1)).max(40),
  showCollectionsInNav: z.boolean(),
  footerBlurb: z.string().trim().max(600),
  footerEmail: z.string().trim().email().or(z.literal("")),
  footerPhone: z.string().trim().max(40),
  footerWhatsapp: z.string().trim().max(40),
  footerColumns: z.array(storefrontFooterColumnSchema).max(6),
  footerShowCategories: z.boolean(),
  footerBottomNote: z.string().trim().max(240),
});

export const settingsSchema = z.object({
  storeName: z.string().trim().min(2).optional(),
  supportEmail: z.string().trim().email().optional(),
  supportPhone: z.string().trim().min(6).optional().or(z.literal("")),
  whatsapp: z.string().trim().min(8).optional().or(z.literal("")),
  freeShippingThresholdPkr: z.number().int().min(0).optional(),
  domesticShippingPkr: z.number().int().min(0).optional(),
  internationalShippingPkr: z.number().int().min(0).optional(),
  usdRate: z.number().positive().optional(),
  lowStockThreshold: z.number().int().min(0).optional(),
  warehouses: z.array(warehouseSchema).max(20).optional(),
  chrome: storefrontChromeSchema.optional(),
});

export const addressSchema = z.object({
  id: z.string().optional(),
  fullName: z.string().trim().min(3),
  phone: z.string().trim().min(10),
  country: z.string().min(2),
  city: z.string().trim().min(2),
  area: z.string().trim().min(2),
  address: z.string().trim().min(8),
  postalCode: z.string().trim().max(20).optional(),
  isDefault: z.boolean().optional(),
});

export const adminAddressSchema = addressSchema.extend({
  customerId: z.string().min(1),
});
