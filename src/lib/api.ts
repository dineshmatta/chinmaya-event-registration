import { RegistrationState } from "./types";

export async function submitRegistration(data: RegistrationState): Promise<void> {
  const payload = {
    registrationId: data.registrationId,
    name: data.name,
    email: data.email,
    phone: data.phone,
    adults: data.adults,
    children: data.children,
    payment_source: data.paymentMethod === "stripe" ? "stripe" : "etransfer",
    contribution: data.subtotal,
  };

  // Use server-side proxy to avoid CORS issues with Google Apps Script
  const response = await fetch("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Failed to submit registration");
  }
}

export async function createCheckoutSession(
  data: RegistrationState
): Promise<string> {
  const lineItems: { name: string; amount: number; quantity: number }[] = [];

  if (data.adults > 0) {
    lineItems.push({ name: "Adults", amount: 5.0, quantity: data.adults });
  }
  if (data.children > 0) {
    lineItems.push({ name: "Child", amount: 5.0, quantity: data.children });
  }
  lineItems.push({
    name: "Processing Fees",
    amount: data.processingFee,
    quantity: 1,
  });

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const payload = {
    lineItems,
    customerEmail: data.email,
    client_reference_id: data.registrationId,
    successUrl: `${origin}/success?regId=${data.registrationId}`,
    cancelUrl: `${origin}/cancel?regId=${data.registrationId}`,
    metadata: { campaign: "2026MothersDay" },
    branding_settings: { display_name: "CMT Mothers Day" },
  };

  const response = await fetch("/api/create-checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Failed to create checkout session");
  }

  const result = await response.json();
  return result.checkoutUrl || result.url;
}

export async function lookupRegistration(
  registrationId: string,
  email: string
): Promise<RegistrationState | null> {
  try {
    const url = `${process.env.NEXT_PUBLIC_GOOGLE_SHEET_URL}?registrationId=${registrationId}&email=${encodeURIComponent(email)}`;
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || !data.registrationId) return null;
    return {
      name: data.name || "",
      email: data.email || email,
      phone: data.phone || "",
      adults: data.adults || 1,
      children: data.children || 0,
      paymentMethod: data.payment_source === "stripe" ? "stripe" : "etransfer",
      registrationId: data.registrationId,
      subtotal: data.contribution || 0,
      processingFee: 0,
      total: data.contribution || 0,
      paymentStatus: data.paymentStatus || "pending",
    };
  } catch {
    return null;
  }
}
