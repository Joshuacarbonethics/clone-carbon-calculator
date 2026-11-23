import Image from "next/image";
import { useRef, useState, type CSSProperties, type Ref } from "react";
import { PhoneInput } from "react-international-phone";
import "react-international-phone/style.css";
import { organizationSchema, phoneNumberSchema } from "@/src/lib/schema";
import { Field } from "../components/Field";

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
  onBack?: () => void;
  continueRef?: Ref<HTMLButtonElement>;
}

type FieldName = keyof AboutValue;

export function About({ value, onChange, onNext, onBack, continueRef }: Props) {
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

  const input =
    "h-[38px] w-full rounded-[8px] border border-[#e0e0e0] bg-[#fdfdfd] px-[12px] py-[8px] text-[14px] font-normal leading-[22px] tracking-[0.14px] text-[#403b3c] outline-none transition focus:border-[#0a3e6d] focus:shadow-[0px_0px_0px_4px_rgba(157,209,255,0.2),0px_1px_2px_0px_rgba(0,0,0,0.25)] aria-[invalid=true]:border-coral-500";

  return (
    <>
      <div className="mx-auto flex w-full max-w-[880px] flex-1 flex-col">
        {onBack && (
          <div className="mb-[16px] landscape-short:mb-[8px] flex h-[24px] items-center">
            <button
              type="button"
              aria-label="Back"
              onClick={onBack}
              className="inline-flex size-[16px] cursor-pointer items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-navy/30"
            >
              <Image src="/figma/arrow-left.svg" alt="" width={16} height={16} unoptimized className="size-[16px]" />
            </button>
          </div>
        )}

        <div className="mb-[32px] landscape-ui:mb-[20px] landscape-short:mb-[12px] flex flex-col gap-[12px] landscape-short:gap-[6px] text-[#403b3c]">
          <h1 className="text-[24px] font-normal leading-[32px] tracking-[-0.12px] text-[#403b3c]" tabIndex={-1}>
            Participant Details
          </h1>
          <p className="text-[14px] font-light leading-[20px] tracking-[0.14px] text-[#403b3c]">
            Please provide your details so we can calculate the emissions from your event participation and share the results with you. Your information will be kept confidential.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-[16px] pb-[20px] landscape-ui:grid-cols-2 landscape-ui:gap-x-[20px] landscape-ui:gap-y-[16px] landscape-short:gap-y-[12px]">
          <Field label="Full name" error={errors.name}>
            {(a) => (
              <input
                {...a}
                ref={nameRef}
                placeholder="John Doe"
                className={input}
                autoComplete="name"
                value={value.name}
                onChange={(e) => onChange({ name: e.target.value })}
              />
            )}
          </Field>
          <Field label="Email address" error={errors.email}>
            {(a) => (
              <input
                {...a}
                ref={emailRef}
                type="email"
                inputMode="email"
                placeholder="johndoe@carbonethics.org"
                className={input}
                autoComplete="email"
                value={value.email}
                onChange={(e) => onChange({ email: e.target.value })}
              />
            )}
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
                className={`flex h-[38px] w-full items-center rounded-[8px] border bg-[#fdfdfd] px-[12px] py-[8px] transition focus-within:border-[#0a3e6d] focus-within:shadow-[0px_0px_0px_4px_rgba(157,209,255,0.2),0px_1px_2px_0px_rgba(0,0,0,0.25)] ${
                  errors.phoneNumber ? "border-coral-500" : "border-[#e0e0e0]"
                }`}
                style={
                  {
                    "--react-international-phone-border-radius": "0.5rem",
                    "--react-international-phone-border-color": "transparent",
                  } as CSSProperties
                }
                inputClassName="!h-[22px] !w-full !border-none !bg-transparent !pl-2.5 !pr-0 !text-[14px] !leading-[22px] !tracking-[0.14px] !text-[#403b3c] !outline-none"
                countrySelectorStyleProps={{
                  buttonClassName: "!h-[22px] !border-0 !border-r !border-[#e0e0e0] !bg-transparent !pl-0 !pr-2.5",
                }}
              />
            )}
          </Field>
          <Field label="Organization" error={errors.organization}>
            {(a) => (
              <input
                {...a}
                ref={organizationRef}
                placeholder="CarbonEthics"
                className={input}
                autoComplete="organization"
                value={value.organization}
                onChange={(e) => onChange({ organization: e.target.value })}
              />
            )}
          </Field>
        </div>
      </div>

      <div className="sticky bottom-0 -mx-[24px] mt-auto bg-[#fdfdfd] px-[24px] pb-[23px] pt-[20px] landscape-ui:-mx-[36px] landscape-ui:border-t landscape-ui:border-[#e0e0e0] landscape-ui:px-[36px] landscape-ui:py-[14px] landscape-short:py-[10px]">
        <div className="mx-auto flex w-full max-w-[880px] landscape-ui:justify-end">
          <button
            ref={continueRef}
            type="button"
            onClick={next}
            className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-[5px] rounded-[12px] bg-[#0a3e6d] px-[16px] py-[8px] text-[16px] font-bold leading-[24px] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 landscape-ui:w-auto landscape-ui:min-w-[200px]"
          >
            <span>Continue</span>
            <Image src="/figma/circle-arrow-right.svg" alt="" width={20} height={20} unoptimized className="size-[20px] shrink-0" />
          </button>
        </div>
      </div>
    </>
  );
}

