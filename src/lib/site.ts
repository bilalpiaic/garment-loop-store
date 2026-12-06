export const site = {
  name: "GarmentLoop",
  tagline: "A circular wardrobe atelier — garments made to last and return.",
  description:
    "GarmentLoop is a modern atelier for circular fashion. Shop jackets, knitwear, and essentials designed for longevity, reuse, and everyday warmth — with guest checkout and cash on delivery across Pakistan.",
  url: "https://garmentloop.com",
  email: "hello@garmentloop.com",
  /** Prefer env; empty/placeholder numbers are hidden on the storefront. */
  phone: process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? "",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
  address: "Lahore, Pakistan",
  freeShippingThresholdPkr: 8000,
  domesticShippingPkr: 300,
  internationalShippingPkr: 7000,
  usdRate: 278,
} as const;

export const pakistanCities = [
  "Karachi",
  "Lahore",
  "Islamabad",
  "Rawalpindi",
  "Faisalabad",
  "Peshawar",
  "Quetta",
  "Multan",
  "Hyderabad",
  "Sialkot",
  "Gujranwala",
  "Bahawalpur",
] as const;

export const countries = [
  { code: "PK", name: "Pakistan" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
] as const;
