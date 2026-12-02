import Image from "next/image";

export function AppHeader() {
  return (
    <header className="flex shrink-0 items-center bg-[#0a3e6d] px-[var(--f-shell-px)] pb-[var(--f-hdr-pb)] pt-[var(--f-hdr-pt)] text-white">
      <div className="mx-auto flex w-full max-w-[1040px] items-center">
        <Image
          src="/ce-calculator-logo.png"
          alt="CarbonEthics Carbon Calculator"
          width={220}
          height={26}
          preload
          decoding="sync"
          unoptimized
          className="h-[var(--f-hdr-logo)] w-auto"
        />
      </div>
    </header>
  );
}

