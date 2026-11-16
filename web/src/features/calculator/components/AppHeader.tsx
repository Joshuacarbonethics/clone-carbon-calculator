import Image from "next/image";

export function AppHeader() {
  return (
    <header className="flex shrink-0 items-center bg-[#0a3e6d] px-[24px] pb-[44px] pt-[32px] text-white">
      <div className="flex items-center gap-2.5">
        <Image
          src="/Logo_Horizontal_White.png"
          alt="CarbonEthics"
          width={122}
          height={38}
          preload
          unoptimized
          className="h-auto w-[122px]"
        />
        <span aria-hidden className="h-6 w-px bg-white/45" />
        <span className="max-w-[57px] text-[10px] font-medium leading-[12px] tracking-[0.3px] text-[#fdfdfd]">
          Carbon Calculator
        </span>
      </div>
    </header>
  );
}

