"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import StepIndicator from "@/components/StepIndicator";
import CounterInput from "@/components/CounterInput";
import {
  generateRegistrationId,
  calculateTotals,
  saveRegistration,
} from "@/lib/utils";
import { submitRegistration, createCheckoutSession, lookupRegistration } from "@/lib/api";
import { RegistrationState } from "@/lib/types";

export default function RegistrationPage() {
  const router = useRouter();

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<"etransfer" | "stripe">("etransfer");

  // UI state
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showLookup, setShowLookup] = useState(false);

  // Lookup form state
  const [lookupRegId, setLookupRegId] = useState("");
  const [lookupEmail, setLookupEmail] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");

  const totals = useMemo(
    () => calculateTotals(adults, children, paymentMethod),
    [adults, children, paymentMethod]
  );

  function validate(): boolean {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = "Full name is required";
    if (!email.trim()) newErrors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      newErrors.email = "Please enter a valid email address";
    if (!phone.trim()) newErrors.phone = "Phone number is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const registrationId = generateRegistrationId();
      const { subtotal, processingFee, total } = totals;

      const registration: RegistrationState = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        adults,
        children,
        paymentMethod,
        registrationId,
        subtotal,
        processingFee,
        total,
        paymentStatus: "pending",
      };

      await submitRegistration(registration);

      if (paymentMethod === "stripe") {
        const paymentLink = await createCheckoutSession(registration);
        registration.stripePaymentLink = paymentLink;
      }

      saveRegistration(registration);
      router.push("/payment");
    } catch {
      setErrors({ form: "Something went wrong. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookupError("");

    if (!lookupRegId.trim() || !lookupEmail.trim()) {
      setLookupError("Both fields are required");
      return;
    }

    setLookupLoading(true);
    try {
      const result = await lookupRegistration(lookupRegId.trim(), lookupEmail.trim());
      if (result) {
        saveRegistration(result);
        router.push("/payment");
      } else {
        setLookupError("Registration not found. Please check your details and try again.");
      }
    } catch {
      setLookupError("Something went wrong. Please try again.");
    } finally {
      setLookupLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-lg mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Event Registration</h1>
          <p className="text-gray-500 mt-1">Fill in your details to register</p>
        </div>

        <StepIndicator currentStep={1} />

        {/* Info Banner */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
          <p className="text-sm text-amber-800">
            Already registered?{" "}
            <button
              type="button"
              onClick={() => setShowLookup(!showLookup)}
              className="font-bold underline hover:text-amber-900"
            >
              Look up your registration
            </button>{" "}
            to complete payment.
          </p>
        </div>

        {/* Lookup Form */}
        {showLookup && (
          <form onSubmit={handleLookup} className="mb-8 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Registration ID
              </label>
              <input
                type="text"
                maxLength={7}
                value={lookupRegId}
                onChange={(e) => setLookupRegId(e.target.value.toUpperCase())}
                placeholder="e.g. ABC1234"
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent text-gray-900 placeholder-gray-400"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={lookupEmail}
                onChange={(e) => setLookupEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent text-gray-900 placeholder-gray-400"
              />
            </div>
            {lookupError && (
              <p className="text-sm text-red-600">{lookupError}</p>
            )}
            <button
              type="submit"
              disabled={lookupLoading}
              className="w-full bg-amber-600 text-white rounded-lg py-3 font-semibold hover:bg-amber-700 disabled:opacity-50 transition-colors"
            >
              {lookupLoading ? "Looking up..." : "Look Up Registration"}
            </button>
            <button
              type="button"
              onClick={() => setShowLookup(false)}
              className="w-full text-sm text-gray-500 hover:text-gray-700"
            >
              Back to new registration
            </button>
          </form>
        )}

        {/* Registration Form */}
        {!showLookup && (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Full Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent text-gray-900 placeholder-gray-400"
                />
              </div>
              {errors.name && <p className="text-sm text-red-600 mt-1">{errors.name}</p>}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                  </svg>
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent text-gray-900 placeholder-gray-400"
                />
              </div>
              {errors.email && <p className="text-sm text-red-600 mt-1">{errors.email}</p>}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone Number
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                  </svg>
                </div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent text-gray-900 placeholder-gray-400"
                />
              </div>
              {errors.phone && <p className="text-sm text-red-600 mt-1">{errors.phone}</p>}
            </div>

            {/* Number of Attendees */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                </svg>
                <span className="text-sm font-medium text-gray-700">Number of Attendees</span>
              </div>
              <CounterInput label="Adults" value={adults} min={1} onChange={setAdults} />
              <CounterInput label="Children" value={children} min={0} onChange={setChildren} />
            </div>

            {/* Cost Display */}
            <div className="pt-2 space-y-1">
              <div className="flex justify-between text-sm text-gray-600">
                <span>Subtotal</span>
                <span>${totals.subtotal.toFixed(2)} ({adults + children} x $5)</span>
              </div>
              {paymentMethod === "stripe" && (
                <div className="flex justify-between text-sm text-gray-600">
                  <span>+ Processing Fees</span>
                  <span>${totals.processingFee.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-gray-900 pt-1">
                <span>Total</span>
                <span>${totals.total.toFixed(2)}</span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="pt-2">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Payment Method
              </label>
              <div className="space-y-3">
                <label
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    paymentMethod === "etransfer"
                      ? "border-amber-500 bg-amber-50"
                      : "border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="etransfer"
                    checked={paymentMethod === "etransfer"}
                    onChange={() => setPaymentMethod("etransfer")}
                    className="sr-only"
                  />
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    paymentMethod === "etransfer" ? "border-amber-600" : "border-gray-400"
                  }`}>
                    {paymentMethod === "etransfer" && (
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-600" />
                    )}
                  </div>
                  <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                  </svg>
                  <span className="text-gray-900 font-medium">e-Transfer</span>
                </label>

                <label
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    paymentMethod === "stripe"
                      ? "border-amber-500 bg-amber-50"
                      : "border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="stripe"
                    checked={paymentMethod === "stripe"}
                    onChange={() => setPaymentMethod("stripe")}
                    className="sr-only"
                  />
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    paymentMethod === "stripe" ? "border-amber-600" : "border-gray-400"
                  }`}>
                    {paymentMethod === "stripe" && (
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-600" />
                    )}
                  </div>
                  <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
                  </svg>
                  <div>
                    <span className="text-gray-900 font-medium">Credit Card</span>
                    <span className="text-xs text-gray-400 ml-1">(2.20% + 30¢ processing fee)</span>
                  </div>
                </label>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                Note: Payment method cannot be changed after registration is submitted.
              </p>
            </div>

            {/* Form-level error */}
            {errors.form && (
              <p className="text-sm text-red-600 text-center">{errors.form}</p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gray-900 text-white rounded-lg py-3 font-semibold hover:bg-gray-800 disabled:opacity-50 transition-colors"
            >
              {loading ? "Submitting..." : "Continue to Payment"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
