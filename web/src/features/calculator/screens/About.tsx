import { useState } from "react";
import { PhoneInput } from "react-international-phone";
import "react-international-phone/style.css";
import { organizationSchema, phoneNumberSchema } from "@/src/lib/schema";
import { ArrowButton } from "../components/ArrowButton";
import { Field } from "../components/Field";
import { StickyNav } from "../components/StickyNav";

interface Props {
  value: { name: string; email: string; phoneNumber: string; organization: string };
  onChange: (v: Partial<Props["value"]>) => void;
  onNext: () => void;
  onBack: () => void;
}

export function About({ value, onChange, onNext, onBack }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({});

  function next() {
    const e: Record<string, string> = {};
    if (!value.name.trim()) e.name = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(value.email)) e.email = "Enter a valid email address";
    // Wajib di FE (beda dari schema.ts server: itu tetap permisif kosong, buat kompatibilitas
    // kiriman UI lama/lain yang belum kirim field ini). Format/panjang tetap dicek sama persis
    // dengan validasi server supaya tamu ditolak di layar ini, bukan baru ketahuan generik di
    // langkah Submit terakhir.
    if (!value.phoneNumber.trim()) {
      e.phoneNumber = "Enter your phone number";
    } else {
      const phone = phoneNumberSchema.safeParse(value.phoneNumber);
      if (!phone.success) e.phoneNumber = phone.error.issues[0]?.message ?? "Enter a valid phone number";
    }
    if (!value.organization.trim()) {
      e.organization = "Enter your organization";
    } else {
      const org = organizationSchema.safeParse(value.organization);
      if (!org.success) e.organization = org.error.issues[0]?.message ?? "Organization is too long";
    }
    setErrors(e);
    if (Object.keys(e).length === 0) onNext();
  }

  const input = "h-[46px] w-full rounded-xl border border-line bg-white px-3.5 text-base outline-none focus:border-navy focus:ring-2 focus:ring-navy/30 aria-[invalid=true]:border-coral-500";

  return (
    <>
      <h1 className="mb-2.5 text-[26px] font-semibold tracking-tight text-navy" tabIndex={-1}>About you</h1>
      <Field label="Full name" error={errors.name}>
        {(a) => <input {...a} className={input} autoComplete="name" value={value.name} onChange={(e) => onChange({ name: e.target.value })} />}
      </Field>
      <Field label="Email address" hint="So we can match your answers to your registration." error={errors.email}>
        {(a) => <input {...a} type="email" inputMode="email" className={input} autoComplete="email" value={value.email} onChange={(e) => onChange({ email: e.target.value })} />}
      </Field>
      <Field label="Phone number" error={errors.phoneNumber}>
        {(a) => (
          <PhoneInput
            defaultCountry="id"
            value={value.phoneNumber}
            onChange={(phone) => onChange({ phoneNumber: phone })}
            inputProps={{ id: a.id, "aria-invalid": a["aria-invalid"], "aria-describedby": a["aria-describedby"], autoComplete: "tel" }}
            className={`flex h-[46px] w-full items-stretch rounded-xl border bg-white focus-within:ring-2 focus-within:ring-navy/30 ${errors.phoneNumber ? "border-coral-500" : "border-line focus-within:border-navy"}`}
            style={{ "--react-international-phone-border-radius": "0.75rem", "--react-international-phone-border-color": "transparent" } as React.CSSProperties}
            inputClassName="!h-full !w-full !border-none !bg-transparent !px-3.5 !text-base !outline-none"
            countrySelectorStyleProps={{ buttonClassName: "!h-full !border-none !bg-transparent !px-2.5" }}
          />
        )}
      </Field>
      <Field label="Organization" error={errors.organization}>
        {(a) => <input {...a} className={input} autoComplete="organization" value={value.organization} onChange={(e) => onChange({ organization: e.target.value })} />}
      </Field>
      <StickyNav onBack={onBack}><ArrowButton type="button" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
