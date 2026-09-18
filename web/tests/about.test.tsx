import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { About } from "@/src/features/calculator/screens/About";

afterEach(() => cleanup());

const value = { name: "", email: "", phoneNumber: "", organization: "" };
const filledValid = { name: "Guest", email: "guest@example.com", phoneNumber: "+62 812-345-678", organization: "CarbonEthics" };

describe("About — field diganti dari Guest category jadi Phone number + Organization", () => {
  it("menampilkan Phone number dan Organization, TIDAK ada Guest category lagi, dan tidak berlabel Optional", () => {
    render(<About value={value} onChange={() => {}} onNext={() => {}} onBack={() => {}} />);
    expect(screen.getByLabelText("Phone number")).toBeDefined();
    expect(screen.getByLabelText("Organization")).toBeDefined();
    expect(screen.queryByText("Guest category")).toBeNull();
    expect(screen.queryByLabelText(/Invited guest|Participant|Organizing committee/)).toBeNull();
    expect(screen.queryByText("Optional.")).toBeNull();
  });

  it("nama/email kosong tetap ditolak seperti sebelumnya", () => {
    const onNext = vi.fn();
    render(<About value={value} onChange={() => {}} onNext={onNext} onBack={() => {}} />);
    fireEvent.click(screen.getByText("Continue"));
    expect(screen.getByText("Enter your full name")).toBeDefined();
    expect(screen.getByText("Enter a valid email address")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("phone number kosong sekarang WAJIB, ditolak", () => {
    const onNext = vi.fn();
    const filled = { ...filledValid, phoneNumber: "" };
    render(<About value={filled} onChange={() => {}} onNext={onNext} onBack={() => {}} />);
    fireEvent.click(screen.getByText("Continue"));
    expect(screen.getByText("Enter your phone number")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("organization kosong sekarang WAJIB, ditolak", () => {
    const onNext = vi.fn();
    const filled = { ...filledValid, organization: "" };
    render(<About value={filled} onChange={() => {}} onNext={onNext} onBack={() => {}} />);
    fireEvent.click(screen.getByText("Continue"));
    expect(screen.getByText("Enter your organization")).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("phone number diisi tapi tidak valid (kependekan) ditolak, tidak lanjut", () => {
    const onNext = vi.fn();
    const filled = { ...filledValid, phoneNumber: "123" };
    render(<About value={filled} onChange={() => {}} onNext={onNext} onBack={() => {}} />);
    fireEvent.click(screen.getByText("Continue"));
    expect(screen.getByText(/valid phone number/i)).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("phone number format internasional (+, spasi, kurung, -) diterima", () => {
    const onNext = vi.fn();
    const filled = { ...filledValid, phoneNumber: "+62 (812) 345-678" };
    render(<About value={filled} onChange={() => {}} onNext={onNext} onBack={() => {}} />);
    fireEvent.click(screen.getByText("Continue"));
    expect(onNext).toHaveBeenCalled();
  });

  it("organization lebih dari 120 karakter ditolak", () => {
    const onNext = vi.fn();
    const filled = { ...filledValid, organization: "a".repeat(121) };
    render(<About value={filled} onChange={() => {}} onNext={onNext} onBack={() => {}} />);
    fireEvent.click(screen.getByText("Continue"));
    expect(screen.getByText(/120 characters/i)).toBeDefined();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("semua field valid -> lanjut", () => {
    const onNext = vi.fn();
    render(<About value={filledValid} onChange={() => {}} onNext={onNext} onBack={() => {}} />);
    fireEvent.click(screen.getByText("Continue"));
    expect(onNext).toHaveBeenCalled();
  });

  it("mengetik di Organization memanggil onChange dengan field yang benar", () => {
    const onChange = vi.fn();
    render(<About value={value} onChange={onChange} onNext={() => {}} onBack={() => {}} />);
    fireEvent.change(screen.getByLabelText("Organization"), { target: { value: "CarbonEthics" } });
    expect(onChange).toHaveBeenCalledWith({ organization: "CarbonEthics" });
  });

  it("Phone number pakai PhoneInput (flag negara + kode dial), default Indonesia, mengetik digit memanggil onChange dengan nomor E.164 bersih", () => {
    const onChange = vi.fn();
    render(<About value={value} onChange={onChange} onNext={() => {}} onBack={() => {}} />);
    const phoneField = screen.getByLabelText("Phone number") as HTMLInputElement;
    expect(phoneField.value.trim()).toBe("+62");
    fireEvent.change(phoneField, { target: { value: "+62 812 345 678" } });
    expect(onChange).toHaveBeenCalledWith({ phoneNumber: "+62812345678" });
  });
});
