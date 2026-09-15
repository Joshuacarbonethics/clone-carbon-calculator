import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "navy" | "outline" };

/** Pola dari web_carbonethics. Lebar mengikuti isi, TIDAK full width. */
export function ArrowButton({ variant = "navy", className = "", children, ...rest }: Props) {
  const solid = variant === "navy";
  return (
    <button
      {...rest}
      className={`group inline-flex min-w-[150px] items-center justify-between gap-3 rounded-[17px] border border-navy py-3 pl-5 pr-3.5 text-base font-semibold transition-[background-position,color] duration-300 bg-no-repeat bg-[length:250%_100%] bg-[position:92%_0] hover:bg-[position:8%_0] disabled:cursor-progress disabled:opacity-75 ${
        solid
          ? "text-white [background-image:linear-gradient(to_left,var(--navy)_50%,transparent_50%)] hover:text-navy"
          : "text-navy [background-image:linear-gradient(to_left,white_50%,transparent_50%)] hover:bg-navy hover:text-white"
      } ${className}`}
    >
      <span>{children}</span>
      <span aria-hidden className={`grid h-7 w-7 place-items-center rounded-full transition-colors ${solid ? "bg-white group-hover:bg-navy" : "bg-navy group-hover:bg-white"}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          className={solid ? "stroke-navy group-hover:stroke-white" : "stroke-white group-hover:stroke-navy"}>
          <path d="M5 12h14M12 5l7 7-7 7" />
        </svg>
      </span>
    </button>
  );
}
