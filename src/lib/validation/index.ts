import { z } from "zod";
import {
  productCategories,
  productTypes,
  productTypeByCategory,
  reportReasons,
  shopCategories,
} from "../../data/options";
import { townships, yangonBounds } from "../../data/townships";
import { parseYangonInput } from "../utils";

export const uuid = z.uuid();
export const name = z
  .string()
  .trim()
  .min(2, "Enter at least two characters for the name.")
  .max(100);
export const email = z.email().max(254);
export const password = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128);

const coordinate = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(
      /^-?\d+(?:\.\d{1,8})?$/,
      "Enter a decimal coordinate with up to 8 places.",
    )
    .transform(Number)
    .pipe(
      z
        .number()
        .min(min, "Use a pin within Yangon.")
        .max(max, "Use a pin within Yangon."),
    );

export const shopInput = z.object({
  name,
  description: z.string().trim().min(5, "Enter a short description.").max(1000),
  category: z.enum(shopCategories),
  phone: z
    .string()
    .trim()
    .regex(/^\+?\d[\d ()-]{5,23}\d$/, "Enter a valid phone number."),
  township: z.enum(townships),
  address: z.string().trim().min(5, "Enter the full shop address.").max(240),
  latitude: coordinate(yangonBounds.south, yangonBounds.north),
  longitude: coordinate(yangonBounds.west, yangonBounds.east),
  hours: z
    .string()
    .trim()
    .max(240)
    .transform((value) => value || null),
});

const integer = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number.")
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));

export type ShopDetails = z.output<typeof shopInput> & { photo: string };

export const productInput = z
  .object({
    name,
    description: z.string().trim().max(1500),
    category: z.enum(productCategories),
    type: z.enum(productTypes),
    originalPrice: integer(1, 2_147_483_647),
    discountedPrice: integer(1, 2_147_483_647),
    quantity: integer(0, 2_147_483_647),
    expiresAt: z.string().transform((value, ctx) => {
      if (!value) return null;
      const date = parseYangonInput(value);
      if (date) return date;
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid Yangon date and time.",
      });
      return z.NEVER;
    }),
  })
  .superRefine((value, ctx) => {
    const requiredType = productTypeByCategory[value.category];
    if (requiredType && value.type !== requiredType) {
      ctx.addIssue({
        code: "custom",
        path: ["type"],
        message: `${value.category} requires the ${requiredType === "FOOD" ? "Food" : "Goods"} product type.`,
      });
    }
    if (value.discountedPrice >= value.originalPrice) {
      ctx.addIssue({
        code: "custom",
        path: ["discountedPrice"],
        message: "The discounted price must be lower than the original price.",
      });
    }
    if (value.type === "FOOD" && !value.expiresAt) {
      ctx.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: "Food requires an expiry date and time.",
      });
    } else if (value.expiresAt && value.expiresAt.getTime() <= Date.now()) {
      ctx.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: "The expiry date and time must be in the future.",
      });
    }
  });

export const reportInput = z.object({
  reason: z.enum(reportReasons),
  description: z
    .string()
    .trim()
    .max(1000)
    .transform((value) => value || null),
});

export const moderationNote = z
  .string()
  .trim()
  .max(1000)
  .transform((value) => value || null);
