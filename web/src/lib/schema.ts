import { z } from "zod";

/**
 * Batas numerik yang ditegakkan server. Diekspor supaya layar form memakai ANGKA YANG SAMA,
 * bukan salinan yang bisa melenceng: batas klien yang lebih longgar berarti tamu baru
 * ditolak di langkah terakhir dengan pesan generik, tanpa tahu field mana yang salah.
 */
export const LIMITS = {
  rooms: { min: 1, max: 50 },
  nights: { min: 1, max: 60 },
  /** Jarak sekali jalan satu trip darat (juga dipakai isian km manual saat Maps gagal). */
  oneWayKm: { max: 5000 },
  /**
   * Jumlah item darat/penerbangan/hotel per kiriman. Satu kiriman jadi SATU baris JSON di
   * tab Staging Apps Script (batas sel Google Sheets: 50.000 karakter) -- tanpa batas ini,
   * kiriman yang sangat besar bisa gagal ditulis, atau lebih buruk, terpotong lalu gagal
   * diproses belakangan padahal tamu sudah terlanjur diberi tahu "berhasil".
   */
  itemsPerScope: { max: 50 },
} as const;

export const latLngSchema = z.object({ lat: z.number(), lng: z.number() });

export const groundTripSchema = z.object({
  mode: z.string().min(1),
  choice: z.string().min(1),
  originTyped: z.string().default(""),
  originLabel: z.string().min(1),
  originLatLng: latLngSchema,
  destinationTyped: z.string().default(""),
  destinationLabel: z.string().min(1),
  destinationLatLng: latLngSchema,
  oneWayKm: z.number().positive().max(LIMITS.oneWayKm.max),
  // "manual" dipertahankan buat kiriman lama (guest dulu ketik sendiri) -- UI sekarang tidak
  // pernah menghasilkannya lagi. "haversine" = fallback garis lurus otomatis saat routing
  // Apps Script gagal; guest tidak diminta isi apa pun. Lihat Ground.tsx.
  distanceSource: z.enum(["maps", "manual", "haversine"]).default("maps"),
});

export const flightSchema = z
  .object({
    from: z.string().length(3),
    via: z.string().length(3).optional(),
    to: z.string().length(3),
    cabinClass: z.enum(["Economy", "Business"]),
  })
  .refine((f) => f.from !== f.to, { message: "Departure and arrival must differ", path: ["to"] });

/**
 * Tanpa `city`: tamu tidak lagi ditanya kota (permintaan ESG), dan kota memang tidak pernah
 * memengaruhi hitungan -- faktor emisinya dipilih murni dari bintang (lihat rows.ts). Kiriman
 * lama yang masih menyertakan `city` tetap diterima; zod membuang key yang tidak dikenal.
 */
export const hotelSchema = z.object({
  star: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  rooms: z.number().int().min(LIMITS.rooms.min).max(LIMITS.rooms.max),
  nights: z.number().int().min(LIMITS.nights.min).max(LIMITS.nights.max),
});

export const GUEST_CATEGORIES = ["Undangan / VIP", "Peserta", "Panitia Organisasi"] as const;
export type GuestCategory = (typeof GUEST_CATEGORIES)[number];

/**
 * Permisif buat nomor internasional -- angka, `+`, spasi, tanda kurung, dan `-`. Jangan
 * dipersempit ke digit doang, banyak format sah pakai semua karakter ini (mis. "+62 812
 * (345) 678-90").
 */
const PHONE_PATTERN = /^[0-9+()\-\s]+$/;

/**
 * Legacy compatibility field: UI lama (main) masih kirim guestCategory. UI baru (branch
 * feat/onboarding-ui-redesign) kirim phoneNumber + organization sebagai gantinya. Jangan
 * pernah memetakan salah satu ke yang lain -- keduanya independen, dan guestCategory TIDAK
 * pernah dianggap sebagai organization.
 */
export const phoneNumberSchema = z.string().trim().refine(
  (v) => v === "" || (v.length >= 6 && v.length <= 30 && PHONE_PATTERN.test(v)),
  { message: "Enter a valid phone number (6-30 characters)" },
);

export const organizationSchema = z.string().trim().max(120, "Organization must be at most 120 characters");

export const submissionSchema = z
  .object({
    event: z.string().max(60).default(""),
    name: z.string().trim().min(1),
    email: z.string().trim().email(),
    // Optional, bukan dihapus: baris historis dan UI lama di main masih mengandalkan ini.
    guestCategory: z.enum(GUEST_CATEGORIES).optional(),
    phoneNumber: phoneNumberSchema.default(""),
    organization: organizationSchema.default(""),
    ground: z.array(groundTripSchema).max(LIMITS.itemsPerScope.max).default([]),
    flights: z.array(flightSchema).max(LIMITS.itemsPerScope.max).default([]),
    hotels: z.array(hotelSchema).max(LIMITS.itemsPerScope.max).default([]),
  })
  .refine((s) => s.ground.length + s.flights.length + s.hotels.length > 0, {
    message: "Select at least one",
  });

export type Submission = z.infer<typeof submissionSchema>;
