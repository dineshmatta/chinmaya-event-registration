import { RegistrationState } from "./types";

const PRICE_PER_PERSON = 5.0;
const STRIPE_PERCENT_FEE = 0.022;
const STRIPE_FIXED_FEE = 0.3;

export function generateRegistrationId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const array = new Uint8Array(7);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => chars[byte % chars.length]).join("");
}

export function calculateTotals(
  adults: number,
  children: number,
  paymentMethod: string
) {
  const subtotal = (adults + children) * PRICE_PER_PERSON;
  const processingFee =
    paymentMethod === "stripe"
      ? Math.round((subtotal * STRIPE_PERCENT_FEE + STRIPE_FIXED_FEE) * 100) /
        100
      : 0;
  const total = Math.round((subtotal + processingFee) * 100) / 100;
  return { subtotal, processingFee, total };
}

const STORAGE_KEY = "cmt_registration";

export function saveRegistration(data: RegistrationState): void {
  if (typeof window !== "undefined") {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
}

export function loadRegistration(): RegistrationState | null {
  if (typeof window !== "undefined") {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored) as RegistrationState;
      } catch {
        sessionStorage.removeItem(STORAGE_KEY);
        return null;
      }
    }
  }
  return null;
}

export function clearRegistration(): void {
  if (typeof window !== "undefined") {
    sessionStorage.removeItem(STORAGE_KEY);
  }
}
