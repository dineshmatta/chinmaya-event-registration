export interface RegistrationState {
  name: string;
  email: string;
  phone: string;
  adults: number;
  children: number;
  paymentMethod: "etransfer" | "stripe";
  registrationId: string;
  subtotal: number;
  processingFee: number;
  total: number;
  stripePaymentLink?: string;
  paymentStatus: "pending" | "completed" | "cancelled";
}
