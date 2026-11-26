import Image from "next/image";

export function AppHeader() {
  return (
    <header className="flex shrink-0 items-center bg-[#0a3e6d] px-[24px] pb-[42px] pt-[28px] text-white portrait-compact:pb-[36px] portrait-compact:pt-[20px] landscape-ui:px-[36px] landscape-ui:pb-[38px] landscape-ui:pt-[18px] landscape-short:pb-[28px] landscape-short:pt-[12px]">
      <div className="mx-auto flex w-full max-w-[1040px] items-center">
        <Image
          src="/ce-calculator-logo.png"
          alt="CarbonEthics Carbon Calculator"
          width={220}
          height={26}
          preload
          decoding="sync"
          unoptimized
          className="h-[26px] w-auto portrait-compact:h-[24px] landscape-ui:h-[30px] landscape-short:h-[22px]"
        />
      </div>
    </header>
  );
}

