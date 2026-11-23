import Image from "next/image";

export function AppHeader() {
  return (
    <header className="flex shrink-0 items-center bg-[#0a3e6d] px-[24px] pb-[44px] pt-[32px] text-white landscape-ui:px-[36px] landscape-ui:pb-[34px] landscape-ui:pt-[18px] landscape-short:pb-[26px] landscape-short:pt-[12px]">
      <div className="mx-auto flex w-full max-w-[880px] items-center">
        <Image
          src="/ce-calculator-logo.png"
          alt="CarbonEthics Carbon Calculator"
          width={220}
          height={26}
          preload
          decoding="sync"
          unoptimized
          className="h-[26px] w-auto landscape-short:h-[22px]"
        />
      </div>
    </header>
  );
}

