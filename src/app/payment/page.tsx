"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import StepIndicator from "@/components/StepIndicator";
import { RegistrationState } from "@/lib/types";
import { loadRegistration, clearRegistration } from "@/lib/utils";

export default function PaymentPage() {
  const router = useRouter();
  const [registration, setRegistration] = useState<RegistrationState | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const data = loadRegistration();
    if (!data) {
      router.push("/");
      return;
    }
    setRegistration(data);
  }, [router]);

  const handleCopy = async () => {
    if (!registration) return;
    await navigator.clipboard.writeText(registration.registrationId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStartNew = () => {
    clearRegistration();
    router.push("/");
  };

  if (!registration) {
    return null;
  }

  const etransferEmail =
    process.env.NEXT_PUBLIC_ETRANSFER_EMAIL || "chinmayatoronto@gmail.com";

  return (
    <main className="min-h-screen bg-white flex items-start justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            Event Registration
          </h1>
          <p className="text-gray-500 mt-1">Complete your payment</p>
        </div>

        {/* Step Indicator */}
        <StepIndicator currentStep={2} />

        {/* Registration ID Card */}
        <div className="bg-gray-50 rounded-xl p-6 mb-4">
          <p className="text-sm text-gray-500 mb-1">Your Registration ID</p>
          <div className="flex items-center justify-between">
            <span className="text-3xl font-bold tracking-wider text-gray-900">
              {registration.registrationId}
            </span>
            <button
              onClick={handleCopy}
              className="ml-3 p-2 text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Copy registration ID"
            >
              {copied ? (
                <span className="text-sm text-green-600 font-medium">
                  Copied!
                </span>
              ) : (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
              )}
            </button>
          </div>
          <p className="text-sm text-gray-400 mt-2">
            Please save this ID for your records
          </p>
        </div>

        {/* Order Summary Card */}
        <div className="border border-gray-200 rounded-xl p-6 mb-4">
          <h2 className="text-lg font-bold text-gray-900 mb-4">
            Order Summary
          </h2>
          <div className="space-y-2">
            <div className="flex justify-between text-gray-700">
              <span>Adults x {registration.adults}</span>
              <span>
                ${(registration.adults * (registration.subtotal / (registration.adults + registration.children))).toFixed(2)}
              </span>
            </div>
            {registration.children > 0 && (
              <div className="flex justify-between text-gray-700">
                <span>Children x {registration.children}</span>
                <span>
                  ${(registration.children * (registration.subtotal / (registration.adults + registration.children))).toFixed(2)}
                </span>
              </div>
            )}
            {registration.paymentMethod === "stripe" &&
              registration.processingFee > 0 && (
                <div className="flex justify-between text-gray-500 text-sm">
                  <span>Processing Fee (2.20% + 30¢)</span>
                  <span>${registration.processingFee.toFixed(2)}</span>
                </div>
              )}
            <div className="border-t border-gray-200 pt-2 mt-2">
              <div className="flex justify-between font-bold text-gray-900">
                <span>Total Amount</span>
                <span>${registration.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Instructions */}
        <div className="mb-4">
          <h2 className="text-lg font-bold text-gray-900 mb-3">
            Payment Instructions
          </h2>

          {registration.paymentMethod === "etransfer" ? (
            <div className="bg-gray-50 rounded-xl p-6 space-y-4">
              <p className="text-gray-700">
                Please send your e-Transfer to:
              </p>
              <div className="flex items-center gap-2">
                <svg
                  className="w-5 h-5 text-gray-500 flex-shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
                <span className="font-medium text-gray-900">
                  {etransferEmail}
                </span>
              </div>
              <p className="text-gray-700">
                Include your Registration ID{" "}
                <span className="font-bold text-gray-900">
                  {registration.registrationId}
                </span>{" "}
                in the message field.
              </p>
              <p className="text-gray-700">
                Amount to send:{" "}
                <span className="font-bold text-gray-900">
                  ${registration.total.toFixed(2)}
                </span>
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-gray-700">
                Click the button below to complete your payment securely via
                credit card.
              </p>
              <button
                onClick={() => {
                  if (registration.stripePaymentLink) {
                    window.open(registration.stripePaymentLink, "_blank");
                  }
                }}
                className="w-full bg-gray-900 text-white py-3 px-4 rounded-lg font-semibold hover:bg-gray-800 transition-colors"
              >
                Pay Now
              </button>
            </div>
          )}
        </div>

        {/* Payment Status Banner */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3 mb-6">
          <svg
            className="w-6 h-6 text-amber-500 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div>
            <p className="text-amber-700 font-bold">Awaiting Payment</p>
            <p className="text-amber-600 text-sm">
              Complete your payment to finish registration
            </p>
          </div>
        </div>

        {/* Start New Registration Link */}
        <div className="text-center">
          <button
            onClick={handleStartNew}
            className="text-gray-500 hover:text-gray-700 text-sm underline transition-colors"
          >
            Start New Registration
          </button>
        </div>
      </div>
    </main>
  );
}
