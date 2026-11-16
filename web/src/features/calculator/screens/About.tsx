import { useRef, useState, type CSSProperties, type Ref } from "react";
import { PhoneInput } from "react-international-phone";
import "react-international-phone/style.css";
import { organizationSchema, phoneNumberSchema } from "@/src/lib/schema";
import { ArrowButton } from "../components/ArrowButton";
import { Field } from "../components/Field";
import { StickyNav } from "../components/StickyNav";

interface AboutValue {
  name: string;
  email: string;
  phoneNumber: string;
  organization: string;
}

interface Props {
  value: AboutValue;
  onChange: (v: Partial<AboutValue>) => void;
  onNext: () => void;
  continueRef?: Ref<HTMLButtonElement>;
}

type FieldName = keyof AboutValue;

export function About({ value, onChange, onNext, continueRef }: Props) {
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const organizationRef = useRef<HTMLInputElement>(null);

  function next() {
    const e: Partial<Record<FieldName, string>> = {};
    if (!value.name.trim()) e.name = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(value.email.trim())) e.email = "Enter a valid email address";

    if (!value.phoneNumber.trim()) {
      e.phoneNumber = "Enter your phone number";
    } else {
      const phone = phoneNumberSchema.safeParse(value.phoneNumber);
      if (!phone.success) e.phoneNumber = phone.error.issues[0]?.message;
    }

    if (!value.organization.trim()) {
      e.organization = "Enter your organization";
    } else {
      const organization = organizationSchema.safeParse(value.organization);
      if (!organization.success) e.organization = organization.error.issues[0]?.message;
    }

    setErrors(e);
    const firstInvalid = (Object.keys(e) as FieldName[])[0];
    if (firstInvalid) {
      ({
        name: nameRef,
        email: emailRef,
        phoneNumber: phoneRef,
        organization: organizationRef,
      })[firstInvalid].current?.focus();
      return;
    }
    onNext();
  }

  const input = "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none transition focus:border-navy focus:ring-2 focus:ring-navy/20 aria-[invalid=true]:border-coral-500";

  return (
    <>
      <h1 className="mb-7 text-[22px] font-medium tracking-tight text-label" tabIndex={-1}>About You</h1>
      <Field label="Full name" error={errors.name}>
        {(a) => <input {...a} ref={nameRef} className={input} autoComplete="name" value={value.name} onChange={(e) => onChange({ name: e.target.value })} />}
      </Field>
      <Field label="Email address" error={errors.email}>
        {(a) => <input {...a} ref={emailRef} type="email" inputMode="email" className={input} autoComplete="email" value={value.email} onChange={(e) => onChange({ email: e.target.value })} />}
      </Field>
      <Field label="Phone number" error={errors.phoneNumber}>
        {(a) => (
          <PhoneInput
            defaultCountry="id"
            value={value.phoneNumber}
            onChange={(phone) => onChange({ phoneNumber: phone })}
            inputRef={phoneRef}
            inputProps={{
              id: a.id,
              "aria-invalid": a["aria-invalid"],
              "aria-describedby": a["aria-describedby"],
              autoComplete: "tel",
            }}
            className={`flex h-10 w-full items-stretch rounded-lg border bg-white focus-within:ring-2 focus-within:ring-navy/20 ${errors.phoneNumber ? "border-coral-500" : "border-line focus-within:border-navy"}`}
            style={{
              "--react-international-phone-border-radius": "0.5rem",
              "--react-international-phone-border-color": "transparent",
            } as CSSProperties}
            inputClassName="!h-full !w-full !border-none !bg-transparent !px-3 !text-sm !outline-none"
            countrySelectorStyleProps={{ buttonClassName: "!h-full !border-none !bg-transparent !px-2.5" }}
          />
        )}
      </Field>
      <Field label="Organization" error={errors.organization}>
        {(a) => <input {...a} ref={organizationRef} className={input} autoComplete="organization" value={value.organization} onChange={(e) => onChange({ organization: e.target.value })} />}
      </Field>
      <StickyNav><ArrowButton ref={continueRef} type="button" size="compact" onClick={next}>Continue</ArrowButton></StickyNav>
    </>
  );
}
