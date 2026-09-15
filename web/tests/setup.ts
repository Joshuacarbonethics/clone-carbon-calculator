import { vi } from "vitest";

// `next/cache` butuh runtime Next.js. Di tes, cache dijadikan pass-through.
vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  revalidateTag: () => {},
}));
