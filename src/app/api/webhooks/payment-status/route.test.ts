import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { NextRequest } from "next/server";

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/webhooks/payment-status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/webhooks/payment-status", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    // Mock fetch globally to prevent actual Google Sheet calls
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("ok")));
  });

  it("returns success for valid payload with registrationId and paymentStatus", async () => {
    const res = await POST(
      makeRequest({
        registrationId: "ABC1234",
        paymentStatus: "completed",
      })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.registrationId).toBe("ABC1234");
    expect(data.paymentStatus).toBe("completed");
  });

  it("returns 400 when registrationId is missing", async () => {
    const res = await POST(
      makeRequest({
        paymentStatus: "completed",
      })
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("registrationId and paymentStatus are required");
  });

  it("returns 400 when paymentStatus is missing", async () => {
    const res = await POST(
      makeRequest({
        registrationId: "ABC1234",
      })
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("registrationId and paymentStatus are required");
  });

  it("returns 400 when body is empty", async () => {
    const res = await POST(makeRequest({}));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("registrationId and paymentStatus are required");
  });

  it("returns 400 for invalid JSON body", async () => {
    const req = new NextRequest(
      "http://localhost/api/webhooks/payment-status",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "not-json",
      }
    );
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid request body");
  });

  it("forwards payment status to Google Sheet when URL is configured", async () => {
    process.env.NEXT_PUBLIC_GOOGLE_SHEET_URL = "https://script.google.com/test";

    const res = await POST(
      makeRequest({
        registrationId: "XYZ9999",
        paymentStatus: "completed",
        payment_source: "stripe",
      })
    );

    expect(res.status).toBe(200);
    expect(fetch).toHaveBeenCalledWith(
      "https://script.google.com/test",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: expect.stringContaining('"registrationId":"XYZ9999"'),
      })
    );
  });

  it("defaults payment_source to 'unknown' when not provided", async () => {
    process.env.NEXT_PUBLIC_GOOGLE_SHEET_URL = "https://script.google.com/test";

    await POST(
      makeRequest({
        registrationId: "ABC1234",
        paymentStatus: "completed",
      })
    );

    expect(fetch).toHaveBeenCalledWith(
      "https://script.google.com/test",
      expect.objectContaining({
        body: expect.stringContaining('"payment_source":"unknown"'),
      })
    );
  });

  it("succeeds even if Google Sheet call fails", async () => {
    process.env.NEXT_PUBLIC_GOOGLE_SHEET_URL = "https://script.google.com/test";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network error"))
    );

    const res = await POST(
      makeRequest({
        registrationId: "ABC1234",
        paymentStatus: "completed",
      })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
  });

  it("skips Google Sheet call when URL is not configured", async () => {
    delete process.env.NEXT_PUBLIC_GOOGLE_SHEET_URL;

    const res = await POST(
      makeRequest({
        registrationId: "ABC1234",
        paymentStatus: "pending",
      })
    );

    expect(res.status).toBe(200);
    // fetch should not have been called (no Google Sheet URL)
    expect(fetch).not.toHaveBeenCalled();
  });

  it("accepts various paymentStatus values", async () => {
    for (const status of ["completed", "pending", "failed", "refunded"]) {
      const res = await POST(
        makeRequest({
          registrationId: "ABC1234",
          paymentStatus: status,
        })
      );
      const data = await res.json();
      expect(res.status).toBe(200);
      expect(data.paymentStatus).toBe(status);
    }
  });
});
