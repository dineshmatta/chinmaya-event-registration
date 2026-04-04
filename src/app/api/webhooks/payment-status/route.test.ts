import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { NextRequest } from "next/server";

const VALID_API_KEY = "test-webhook-key-123";

function makeRequest(
  body: unknown,
  apiKey?: string | null
): NextRequest {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey !== null) {
    headers["x-api-key"] = apiKey ?? VALID_API_KEY;
  }
  return new NextRequest("http://localhost/api/webhooks/payment-status", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("POST /api/webhooks/payment-status", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("ok")));
    process.env.WEBHOOK_API_KEY = VALID_API_KEY;
  });

  // --- Authentication tests ---

  it("returns 401 when x-api-key header is missing", async () => {
    const res = await POST(makeRequest({ registrationId: "ABC1234", paymentStatus: "completed" }, null));
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
  });

  it("returns 401 when x-api-key is invalid", async () => {
    const res = await POST(makeRequest({ registrationId: "ABC1234", paymentStatus: "completed" }, "wrong-key"));
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
  });

  it("returns 401 when WEBHOOK_API_KEY env var is not set", async () => {
    delete process.env.WEBHOOK_API_KEY;
    const res = await POST(makeRequest({ registrationId: "ABC1234", paymentStatus: "completed" }));
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
  });

  // --- Valid request tests ---

  it("returns success for valid payload with correct API key", async () => {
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

  // --- Validation tests ---

  it("returns 400 when registrationId is missing", async () => {
    const res = await POST(
      makeRequest({ paymentStatus: "completed" })
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("registrationId and paymentStatus are required");
  });

  it("returns 400 when paymentStatus is missing", async () => {
    const res = await POST(
      makeRequest({ registrationId: "ABC1234" })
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
        headers: {
          "Content-Type": "application/json",
          "x-api-key": VALID_API_KEY,
        },
        body: "not-json",
      }
    );
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid request body");
  });

  // --- Google Sheet forwarding tests ---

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
