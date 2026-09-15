import { z } from "zod";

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
  oneWayKm: z.number().positive().max(5000),
  distanceSource: z.enum(["maps", "manual"]).default("maps"),
});

export const flightSchema = z
  .object({
    from: z.string().length(3),
    via: z.string().length(3).optional(),
    to: z.string().length(3),
    cabinClass: z.enum(["Economy", "Business"]),
  })
  .refine((f) => f.from !== f.to, { message: "Departure and arrival must differ", path: ["to"] });

export const hotelSchema = z.object({
  city: z.string().min(1),
  star: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  rooms: z.number().int().min(1).max(50),
  nights: z.number().int().min(1).max(60),
});

export const GUEST_CATEGORIES = ["Undangan / VIP", "Peserta", "Panitia Organisasi"] as const;
export type GuestCategory = (typeof GUEST_CATEGORIES)[number];

export const submissionSchema = z
  .object({
    event: z.string().max(60).default(""),
    name: z.string().trim().min(1),
    email: z.string().trim().email(),
    guestCategory: z.enum(GUEST_CATEGORIES),
    ground: z.array(groundTripSchema).default([]),
    flights: z.array(flightSchema).default([]),
    hotels: z.array(hotelSchema).default([]),
  })
  .refine((s) => s.ground.length + s.flights.length + s.hotels.length > 0, {
    message: "Select at least one",
  });

export type Submission = z.infer<typeof submissionSchema>;
