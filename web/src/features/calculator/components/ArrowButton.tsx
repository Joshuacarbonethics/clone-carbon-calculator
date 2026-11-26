import { forwardRef, type ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "navy" | "outline";
  size?: "default" | "compact";
};

/** Pola dari web_carbonethics. Lebar mengikuti isi, TIDAK full width. */
export const ArrowButton = forwardRef<HTMLButtonElement, Props>(function ArrowButton(
  { variant = "navy", size = "default", className = "", children, ...rest },
  ref,
) {
  const solid = variant === "navy";
  const compact = size === "compact";
  return (
    <button
      ref={ref}
      {...rest}
      className={`group inline-flex cursor-pointer items-center justify-between border border-navy font-semibold transition-[background-position,color] duration-300 bg-no-repeat bg-[length:250%_100%] bg-[position:92%_0] hover:bg-[position:8%_0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 focus-visible:ring-offset-2 disabled:cursor-progress disabled:opacity-75 ${
        compact
          ? "min-h-[40px] min-w-[148px] gap-3 rounded-[12px] py-2 pl-4 pr-2 text-sm"
          : "min-w-[150px] gap-3 rounded-[17px] py-3 pl-5 pr-3.5 text-base"
      } ${
        solid
          ? "text-white [background-image:linear-gradient(to_left,var(--navy)_50%,transparent_50%)] hover:text-navy"
          : "bg-[#fdfdfd] text-navy [background-image:linear-gradient(to_left,var(--white)_50%,var(--navy)_50%)] hover:text-white"
      } ${className}`}
    >
      <span>{children}</span>
      <span aria-hidden className={`grid place-items-center rounded-full transition-colors ${compact ? "h-6 w-6" : "h-7 w-7"} ${solid ? "bg-white group-hover:bg-navy" : "bg-navy group-hover:bg-white"}`}>
        <svg width={compact ? 16 : 18} height={compact ? 16 : 18} viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          className={solid ? "stroke-navy group-hover:stroke-white" : "stroke-white group-hover:stroke-navy"}>
          <path d="M5 12h14M12 5l7 7-7 7" />
        </svg>
      </span>
    </button>
  );
});
