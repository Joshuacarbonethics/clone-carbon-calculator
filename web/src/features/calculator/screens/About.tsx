import Image from "next/image";
import { useRef, useState, type CSSProperties, type Ref } from "react";
import { PhoneInput } from "react-international-phone";
import "react-international-phone/style.css";
import { organizationSchema, phoneNumberSchema } from "@/src/lib/schema";
import { Field } from "../components/Field";
import { incompleteMessage, useToast } from "../components/Toast";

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
  const { showToast, dismissToast } = useToast();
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
      showToast(incompleteMessage(e));
      ({
        name: nameRef,
        email: emailRef,
        phoneNumber: phoneRef,
        organization: organizationRef,
      })[firstInvalid].current?.focus();
      return;
    }
    dismissToast();
    onNext();
  }

  const input =
    "h-[var(--f-input-h)] w-full rounded-[var(--f-input-r)] border border-[#e0e0e0] bg-[#fdfdfd] px-[var(--f-input-px)] py-[calc(2px_+_6_*_var(--hpx))] text-[length:var(--f-input-fs)] font-normal leading-[var(--f-input-lh)] tracking-[0.14px] text-[#403b3c] placeholder:text-[#949494] outline-none transition hover:border-[#b8c4ce] focus:border-[#0a3e6d] focus:shadow-[0px_0px_0px_4px_rgba(157,209,255,0.2),0px_1px_2px_0px_rgba(0,0,0,0.25)] aria-[invalid=true]:border-coral-500 micro-widget:py-[1px] micro-widget:focus:shadow-[0px_0px_0px_2px_rgba(157,209,255,0.25)]";

  return (
    <>
      <div className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col">
        <div className="mb-[calc(4px_+_20_*_var(--hpx))] flex flex-col gap-[calc(4px_+_6_*_var(--hpx))] text-[#403b3c] ultra-short:flex-row ultra-short:items-center ultra-short:gap-[4px] micro-widget:mb-[3px] micro-widget:gap-[3px]">
          {onBack && (
            <div className="mb-[calc(2px_+_2_*_var(--hpx))] flex h-[var(--f-back-btn)] items-center ultra-short:mb-0">
              <button
                type="button"
                aria-label="Back"
                onClick={onBack}
                className="-ml-[calc(4px_+_4_*_var(--wpx))] inline-flex size-[var(--f-back-btn)] cursor-pointer items-center justify-center rounded-[8px] outline-none transition hover:bg-[#eaf6fd]/70 focus-visible:ring-2 focus-visible:ring-navy/30 micro-widget:-ml-[2px] micro-widget:shrink-0"
              >
                <Image src="/figma/arrow-left.svg" alt="" width={16} height={16} unoptimized className="size-[var(--f-back-icon)]" />
              </button>
            </div>
          )}
          <div className="flex min-w-0 flex-col gap-[calc(4px_+_6_*_var(--hpx))]">
            <h1 className="text-[length:var(--f-about-h1)] font-normal leading-[var(--f-about-h1-lh)] tracking-[-0.12px] text-[#403b3c] ultra-short:font-medium micro-widget:whitespace-nowrap" tabIndex={-1}>
              Participant Details
            </h1>
            <p className="text-[length:var(--f-intro-item-fs)] font-light leading-[var(--f-intro-item-lh)] tracking-[0.14px] text-[#403b3c] landscape-ui:max-w-[680px] ultra-short:hidden">
              Please provide your details so we can calculate the emissions from your event participation and share the results with you. Your information will be kept confidential.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-[calc(5px_+_11_*_var(--hpx))] pb-[calc(6px_+_18_*_var(--hpx))] landscape-ui:grid-cols-2 landscape-ui:gap-x-[calc(10px_+_10_*_var(--wpx))] landscape-ui:gap-y-[calc(5px_+_11_*_var(--hpx))] micro-widget:grid-cols-1 micro-widget:gap-[4px] micro-widget:pb-[4px]">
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
                className={`ce-phone-input flex h-[var(--f-input-h)] w-full items-center rounded-[var(--f-input-r)] border bg-[#fdfdfd] px-[var(--f-input-px)] py-[calc(2px_+_6_*_var(--hpx))] transition hover:border-[#b8c4ce] focus-within:border-[#0a3e6d] focus-within:shadow-[0px_0px_0px_4px_rgba(157,209,255,0.2),0px_1px_2px_0px_rgba(0,0,0,0.25)] micro-widget:py-[1px] micro-widget:focus-within:shadow-[0px_0px_0px_2px_rgba(157,209,255,0.25)] ${
                  errors.phoneNumber ? "border-coral-500" : "border-[#e0e0e0]"
                }`}
                style={
                  {
                    "--react-international-phone-border-radius": "0.5rem",
                    "--react-international-phone-border-color": "transparent",
                  } as CSSProperties
                }
                inputClassName="!h-[calc(14px_+_8_*_var(--hpx))] !w-full !border-none !bg-transparent !pl-[calc(4px_+_6_*_var(--wpx))] !pr-0 !text-[length:var(--f-input-fs)] !leading-[var(--f-input-lh)] !tracking-[0.14px] !text-[#403b3c] !outline-none"
                countrySelectorStyleProps={{
                  buttonClassName: "!h-[calc(14px_+_8_*_var(--hpx))] !rounded-none !border-0 !border-r !border-[#e0e0e0] !bg-transparent !pl-0 !pr-[calc(4px_+_6_*_var(--wpx))]",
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

      <div className="sticky bottom-0 z-20 -mx-[var(--f-shell-px)] mt-auto border-t border-[#e0e0e0] bg-[#fdfdfd] px-[var(--f-shell-px)] py-[var(--f-footer-py)] nano-short:static nano-short:mx-0 nano-short:border-t-0 nano-short:px-0 nano-short:py-[5px] micro-widget:py-[2px]">
        <div className="mx-auto flex w-full max-w-[1040px] landscape-ui:justify-end">
          <button
            ref={continueRef}
            type="button"
            onClick={next}
            className="flex min-h-[var(--f-cta-h)] w-full cursor-pointer items-center justify-center gap-[calc(5px_+_3_*_var(--wpx))] whitespace-nowrap rounded-[var(--f-cta-r)] bg-[#0a3e6d] px-[calc(12px_+_8_*_var(--wpx))] py-[calc(2px_+_7_*_var(--hpx))] text-[length:var(--f-cta-fs)] font-bold leading-[var(--f-cta-lh)] text-[#fdfdfd] transition hover:bg-[#123f69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/35 landscape-ui:w-auto landscape-ui:min-w-[calc(130px_+_70_*_var(--wpx))] micro-widget:w-full micro-widget:min-w-0 micro-widget:px-[8px] micro-widget:py-[2px]"
          >
            <span className="whitespace-nowrap">Continue</span>
            <Image src="/figma/circle-arrow-right.svg" alt="" width={20} height={20} unoptimized className="size-[var(--f-cta-icon)] shrink-0" />
          </button>
        </div>
      </div>
    </>
  );
}

