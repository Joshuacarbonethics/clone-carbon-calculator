import Image from "next/image";

export function AppHeader() {
  return (
    <header className="flex shrink-0 items-center bg-[#0a3e6d] px-[24px] pb-[44px] pt-[32px] text-white">
      <Image
        src="/ce-calculator-logo.png"
        alt="CarbonEthics Carbon Calculator"
        width={220}
        height={26}
        preload
        decoding="sync"
        unoptimized
        className="h-[26px] w-auto"
      />
    </header>
  );
}

