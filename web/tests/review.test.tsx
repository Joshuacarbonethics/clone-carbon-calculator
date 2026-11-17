import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Review } from "@/src/features/calculator/screens/Review";
import { initialState } from "@/src/features/calculator/state";

vi.mock("@/src/features/calculator/components/TurnstileWidget", () => ({
  TurnstileWidget: ({ onVerify }: { onVerify: (t: string) => void }) => {
    useEffect(() => onVerify("token-uji"), []); // eslint-disable-line react-hooks/exhaustive-deps
    return null;
  },
}));

function stubFetch(onSubmit: () => Promise<Response> | Response) {
  vi.stubGlobal("fetch", vi.fn((url: string) =>
    String(url).includes("/api/verify-turnstile")
      ? Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      : Promise.resolve(onSubmit()),
  ));
}

afterEach(() => vi.unstubAllGlobals());

describe("Review", () => {
  it("menampilkan profil dan penerbangan sebagai kartu baris berlabel", () => {
    stubFetch(() => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const draft = initialState("").draft;
    draft.modes.flight = true;
    draft.data = {
      ...draft.data,
      name: "Budi",
      email: "budi@example.com",
      phoneNumber: "+62 812 3456",
      organization: "CarbonEthics",
      guestCategory: undefined,
      flights: [{ from: "UPG", to: "CGK", via: "SUB", cabinClass: "Business" }],
    };
    render(<Review draft={draft} onEdit={() => {}} onAddCategory={() => {}} onBack={() => {}} onDone={() => {}} />);

    const about = screen.getByRole("region", { name: "Participant Details" });
    expect(within(about).getByText("Name")).toBeDefined();
    expect(within(about).getByText("Budi")).toBeDefined();
    expect(within(about).getByText("Phone Number")).toBeDefined();
    expect(within(about).getByText("CarbonEthics")).toBeDefined();
    const flight = screen.getByRole("region", { name: "Air Travel" });
    expect(within(flight).getByText("FLIGHTS 1")).toBeDefined();
    for (const value of ["UPG", "CGK", "With a Stop", "SUB", "Business"]) {
      expect(within(flight).getByText(value)).toBeDefined();
    }
    expect(within(about).queryByText("Participant")).toBeNull();
    expect(screen.queryByText(/VIP/)).toBeNull();
  });

  it("menampilkan hotel tanpa baris kota", () => {
    stubFetch(() => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const draft = initialState("").draft;
    draft.modes.hotel = true;
    draft.data.hotels = [{ star: 4, rooms: 2, nights: 3 }];

    render(<Review draft={draft} onEdit={() => {}} onAddCategory={() => {}} onBack={() => {}} onDone={() => {}} />);

    const hotel = screen.getByRole("region", { name: "Hotel Stays" });
    expect(within(hotel).queryByText("City")).toBeNull();
    expect(within(hotel).getByText("4 ★")).toBeDefined();
    expect(within(hotel).getByText("2")).toBeDefined();
    expect(within(hotel).getByText("3")).toBeDefined();
  });

  it("uses the Figma pencil Edit actions for About you and Category", () => {
    stubFetch(() => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const onAddCategory = vi.fn();
    const onEdit = vi.fn();
    render(<Review draft={initialState("").draft} onEdit={onEdit} onAddCategory={onAddCategory} onBack={() => {}} onDone={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit Category" }));
    expect(onAddCategory).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Edit Participant Details" }));
    expect(onEdit).toHaveBeenCalledWith("about");
  });

  it("shows the public Mini Bus label and hides its internal no-choice value", () => {
    stubFetch(() => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const draft = initialState("").draft;
    draft.modes.ground = true;
    draft.data.ground = [{
      mode: "mini-bus-angkot-jaklingko",
      choice: "no-choice",
      originTyped: "Jakarta",
      originLabel: "Jakarta",
      originLatLng: { lat: -6.2, lng: 106.8 },
      destinationTyped: "Bogor",
      destinationLabel: "Bogor",
      destinationLatLng: { lat: -6.6, lng: 106.8 },
      oneWayKm: 50,
      distanceSource: "maps",
    }];

    render(<Review draft={draft} onEdit={() => {}} onAddCategory={() => {}} onBack={() => {}} onDone={() => {}} />);

    const ground = screen.getByRole("region", { name: "Land Travel" });
    expect(within(ground).getByText("Mini Bus (Angkot/Jaklingko)")).toBeDefined();
    expect(within(ground).queryByText("mini-bus-angkot-jaklingko")).toBeNull();
    expect(within(ground).queryByText("Fuel?")).toBeNull();
    expect(within(ground).queryByText("no-choice")).toBeNull();
  });

  it("gagal simpan: tampilkan Not saved yet dan JANGAN pindah ke hasil", async () => {
    stubFetch(() => new Response(JSON.stringify({ ok: false, error: "Not saved yet" }), { status: 502 }));
    const onDone = vi.fn();
    render(<Review draft={initialState("").draft} onEdit={() => {}} onAddCategory={() => {}} onBack={() => {}} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(screen.getByText(/not saved yet/i)).toBeDefined());
    expect(onDone).not.toHaveBeenCalled();
  });

  it("berhasil: meneruskan hasil dari server", async () => {
    const result = { groundKg: 1, flightKg: 2, hotelKg: 3, totalKg: 6 };
    stubFetch(() => new Response(JSON.stringify({ ok: true, result }), { status: 200 }));
    const onDone = vi.fn();
    render(<Review draft={initialState("").draft} onEdit={() => {}} onAddCategory={() => {}} onBack={() => {}} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(result));
  });

  it("saat submit masih pending: Back, Edit Category, dan Edit About you terkunci", async () => {
    let resolveFetch!: (r: Response) => void;
    const pending = new Promise<Response>((resolve) => { resolveFetch = resolve; });
    stubFetch(() => pending);
    const onBack = vi.fn();
    const onEdit = vi.fn();
    const onAddCategory = vi.fn();
    const onDone = vi.fn();
    render(<Review draft={initialState("").draft} onEdit={onEdit} onAddCategory={onAddCategory} onBack={onBack} onDone={onDone} />);

    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect((screen.getByRole("button", { name: /calculating/i }) as HTMLButtonElement).disabled).toBe(true));

    const backButton = screen.getByRole("button", { name: /back/i }) as HTMLButtonElement;
    const editButton = screen.getByRole("button", { name: "Edit Participant Details" }) as HTMLButtonElement;
    const addButton = screen.getByRole("button", { name: "Edit Category" }) as HTMLButtonElement;
    expect(backButton.disabled).toBe(true);
    expect(editButton.disabled).toBe(true);
    expect(addButton.disabled).toBe(true);

    fireEvent.click(backButton);
    fireEvent.click(editButton);
    fireEvent.click(addButton);
    expect(onBack).not.toHaveBeenCalled();
    expect(onEdit).not.toHaveBeenCalled();
    expect(onAddCategory).not.toHaveBeenCalled();

    resolveFetch(new Response(JSON.stringify({ ok: true, result: { groundKg: 0, flightKg: 0, hotelKg: 0, totalKg: 0 } }), { status: 200 }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });
});
