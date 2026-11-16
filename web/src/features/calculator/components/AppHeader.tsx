import Image from "next/image";

export function AppHeader() {
  return (
    <header className="flex h-[98px] shrink-0 items-start bg-navy px-5 pt-5 text-white">
      <div className="flex items-center gap-3">
        <Image
          src="/Logo_Horizontal_White.png"
          alt="CarbonEthics"
          width={122}
          height={38}
          preload
          unoptimized
          className="h-auto w-[122px]"
        />
        <span aria-hidden className="h-7 w-px bg-white/45" />
        <span className="max-w-14 text-[9px] font-medium leading-[1.25] text-white/90">
          Carbon Calculator
        </span>
      </div>
    </header>
  );
}
