
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const ALLOWED_BASES = ["int", "number", "string"] as const;
type BaseType = typeof ALLOWED_BASES[number];

type Constraints = {
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
};

type RefinementDefinition = {
  kind: "refinement";
  base: BaseType;
  constraints: Constraints;
};

const ALLOWED_HOSTNAMES = [
  "behavioural-api-visualizer.vercel.app",
  "localhost",
];

// --------------------------------------------------
// 1. Cloudflare Turnstile verification
// --------------------------------------------------

async function verifyTurnstile(
  token: unknown,
): Promise<{ valid: boolean; error?: string }> {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");

  if (!secret) {
    console.error("TURNSTILE_SECRET_KEY is not configured.");

    return {
      valid: false,
      error: "Verification service is not configured.",
    };
  }

  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 2048
  ) {
    return {
      valid: false,
      error: "A valid Turnstile token is required.",
    };
  }

  try {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          secret,
          response: token,
        }),
      },
    );

    if (!response.ok) {
      console.error("Cloudflare verification request failed.");

      return {
        valid: false,
        error: "Unable to verify the security challenge.",
      };
    }

    const result = await response.json() as {
      success?: boolean;
      hostname?: string;
    };

    if (
      result.success !== true ||
      typeof result.hostname !== "string" ||
      !ALLOWED_HOSTNAMES.includes(result.hostname)
    ) {
      console.warn("Turnstile verification rejected the request.");

      return {
        valid: false,
        error: "Security verification failed. Please try again.",
      };
    }

    return { valid: true };
  } catch (error) {
    console.error("Turnstile verification error:", error);

    return {
      valid: false,
      error: "Security verification is temporarily unavailable.",
    };
  }
}

// --------------------------------------------------
// 2. Get visitor IP and create a private HMAC hash
// --------------------------------------------------

function getClientIp(req: Request): string | null {
  // Supabase's edge gateway supplies the forwarding headers.
  // Do not accept an IP address from the JSON request body.
  const forwardedFor = req.headers.get("x-forwarded-for");

  if (forwardedFor) {
    const addresses = forwardedFor
      .split(",")
      .map((address) => address.trim())
      .filter(Boolean);

    // The final address is used as the gateway-reported client address.
    const candidate = addresses[addresses.length - 1];

    if (candidate && candidate.length <= 64) {
      return candidate;
    }
  }

  const realIp = req.headers.get("x-real-ip")?.trim();

  if (realIp && realIp.length <= 64) {
    return realIp;
  }

  return null;
}

async function createClientHash(
  ip: string,
): Promise<string> {
  const secret = Deno.env.get("RATE_LIMIT_HASH_SECRET");

  if (!secret) {
    throw new Error("RATE_LIMIT_HASH_SECRET is not configured.");
  }

  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    {
      name: "HMAC",
      hash: "SHA-256",
    },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(ip),
  );

  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// --------------------------------------------------
// 3. Validate the refinement definition
// --------------------------------------------------

function validateDefinition(
  definition: unknown,
):
  | { valid: true; value: RefinementDefinition }
  | { valid: false; error: string } {

  if (
    !definition ||
    typeof definition !== "object" ||
    Array.isArray(definition)
  ) {
    return {
      valid: false,
      error: "Definition must be a JSON object.",
    };
  }

  const def = definition as Record<string, unknown>;

  if (
    Object.keys(def).length !== 3 ||
    def.kind !== "refinement" ||
    typeof def.base !== "string" ||
    !ALLOWED_BASES.includes(def.base as BaseType)
  ) {
    return {
      valid: false,
      error:
        "A refinement must contain kind, base and constraints, and use int, number or string as its base.",
    };
  }

  if (
    !def.constraints ||
    typeof def.constraints !== "object" ||
    Array.isArray(def.constraints)
  ) {
    return {
      valid: false,
      error: "Constraints must be a JSON object.",
    };
  }

  const constraints = def.constraints as Record<string, unknown>;
  const keys = Object.keys(constraints);

  if (keys.length === 0) {
    return {
      valid: false,
      error: "At least one restrictive constraint is required.",
    };
  }

  const allowed: Record<BaseType, string[]> = {
    int: ["minimum", "maximum"],
    number: ["minimum", "maximum"],
    string: ["minLength", "maxLength"],
  };

  for (const key of keys) {
    if (!allowed[def.base as BaseType].includes(key)) {
      return {
        valid: false,
        error: `Constraint '${key}' is not supported for ${def.base}.`,
      };
    }

    const value = constraints[key];

    if (typeof value !== "number" || !Number.isFinite(value)) {
      return {
        valid: false,
        error: `${key} must be a finite number.`,
      };
    }

    if (def.base === "int" && !Number.isSafeInteger(value)) {
      return {
        valid: false,
        error: `${key} must be a safe integer for int.`,
      };
    }

    if (def.base === "string") {
      if (
        !Number.isInteger(value) ||
        value < 0 ||
        value > 10000
      ) {
        return {
          valid: false,
          error: `${key} must be an integer between 0 and 10000.`,
        };
      }
    }
  }

  if (
    typeof constraints.minimum === "number" &&
    typeof constraints.maximum === "number" &&
    constraints.minimum > constraints.maximum
  ) {
    return {
      valid: false,
      error: "Minimum cannot exceed maximum.",
    };
  }

  if (
    typeof constraints.minLength === "number" &&
    typeof constraints.maxLength === "number" &&
    constraints.minLength > constraints.maxLength
  ) {
    return {
      valid: false,
      error: "minLength cannot exceed maxLength.",
    };
  }

  if (
    def.base === "string" &&
    constraints.minLength === 0 &&
    constraints.maxLength === undefined
  ) {
    return {
      valid: false,
      error: "minLength: 0 alone does not restrict the string type.",
    };
  }

  return {
    valid: true,
    value: {
      kind: "refinement",
      base: def.base as BaseType,
      constraints: constraints as Constraints,
    },
  };
}

// --------------------------------------------------
// 4. Edge Function
// --------------------------------------------------

export default {
  fetch: withSupabase(
    { auth: "publishable" },
    async (req, ctx) => {
      if (req.method !== "POST") {
        return Response.json(
          { error: "Only POST requests are supported." },
          { status: 405 },
        );
      }

      // Reject obviously oversized request bodies.
      const contentLength = Number(
        req.headers.get("content-length") || "0",
      );

      if (
        Number.isFinite(contentLength) &&
        contentLength > 16_384
      ) {
        return Response.json(
          { error: "Request body is too large." },
          { status: 413 },
        );
      }

      let body: unknown;

      try {
        body = await req.json();
      } catch {
        return Response.json(
          { error: "Request body must contain valid JSON." },
          { status: 400 },
        );
      }

      if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
      ) {
        return Response.json(
          { error: "Request body must be a JSON object." },
          { status: 400 },
        );
      }

      const input = body as Record<string, unknown>;

      const allowedFields = [
        "name",
        "description",
        "definition",
        "turnstileToken",
      ];

      if (
        Object.keys(input).some(
          (key) => !allowedFields.includes(key),
        )
      ) {
        return Response.json(
          { error: "Request contains unsupported fields." },
          { status: 400 },
        );
      }

      // --------------------------------------------------
      // STEP A: Verify Turnstile
      // --------------------------------------------------

      const turnstile = await verifyTurnstile(
        input.turnstileToken,
      );

      if (!turnstile.valid) {
        return Response.json(
          {
            approved: false,
            error: turnstile.error,
          },
          { status: 403 },
        );
      }

      // --------------------------------------------------
      // STEP B: Validate the submission
      // --------------------------------------------------

      const name = input.name;
      const description = input.description;

      if (
        typeof name !== "string" ||
        !/^[A-Za-z][A-Za-z0-9_]{0,49}$/.test(name)
      ) {
        return Response.json(
          {
            error:
              "Type name must start with a letter and contain only letters, numbers or underscores (maximum 50 characters).",
          },
          { status: 400 },
        );
      }

      if (
        typeof description !== "string" ||
        description.trim().length === 0 ||
        description.trim().length > 500
      ) {
        return Response.json(
          {
            error:
              "Description is required and must not exceed 500 characters.",
          },
          { status: 400 },
        );
      }

      const validation = validateDefinition(input.definition);

      if (!validation.valid) {
        return Response.json(
          {
            approved: false,
            error: validation.error,
          },
          { status: 400 },
        );
      }

      const definition = validation.value;

      // --------------------------------------------------
      // STEP C: Find the foundational parent type
      // --------------------------------------------------

      const { data: baseType, error: lookupError } =
        await ctx.supabaseAdmin
          .from("types")
          .select("id, name, category")
          .eq("name", definition.base)
          .maybeSingle();

      if (lookupError) {
        console.error("Base type lookup failed:", lookupError);

        return Response.json(
          {
            error: "Unable to verify the foundational type.",
          },
          { status: 500 },
        );
      }

      if (!baseType || baseType.category !== "primitive") {
        return Response.json(
          {
            error: "The selected foundational type does not exist.",
          },
          { status: 400 },
        );
      }

      // --------------------------------------------------
      // STEP D: Apply the database-backed rate limit
      // --------------------------------------------------

      const clientIp = getClientIp(req);

      if (!clientIp) {
        console.error("Could not determine the visitor IP.");

        return Response.json(
          {
            error: "Unable to identify the request source securely.",
          },
          { status: 503 },
        );
      }

      let clientHash: string;

      try {
        clientHash = await createClientHash(clientIp);
      } catch (error) {
        console.error("Client hash generation failed:", error);

        return Response.json(
          {
            error: "Rate-limiting service is not configured correctly.",
          },
          { status: 503 },
        );
      }

      const { data: quotaAvailable, error: quotaError } =
        await ctx.supabaseAdmin.rpc(
          "consume_submission_quota",
          {
            p_client_hash: clientHash,
          },
        );

      if (quotaError) {
        console.error("Rate-limit database request failed:", quotaError);

        // Fail closed: do not accept submissions if rate limiting fails.
        return Response.json(
          {
            error: "Unable to check the submission limit. Please try again later.",
          },
          { status: 503 },
        );
      }

      if (quotaAvailable !== true) {
        return Response.json(
          {
            approved: false,
            error:
              "You have reached the limit of 20 submissions in 15 minutes. Please try again later.",
          },
          {
            status: 429,
            headers: {
              "Retry-After": "900",
            },
          },
        );
      }

      // --------------------------------------------------
      // STEP E: Insert the type and relationship atomically
      // --------------------------------------------------

      const { data: newTypeId, error: submissionError } =
        await ctx.supabaseAdmin.rpc(
          "submit_type_transaction",
          {
            p_name: name.trim(),
            p_description: description.trim(),
            p_category: "custom",
            p_definition: definition,
            p_supertype_id: baseType.id,
          },
        );

      if (submissionError) {
        console.error("Type submission failed:", submissionError);

        const message = submissionError.message ?? "";

        if (
          message.toLowerCase().includes("already exists") ||
          message.toLowerCase().includes("duplicate")
        ) {
          return Response.json(
            {
              error: "A type with this name already exists.",
            },
            { status: 409 },
          );
        }

        return Response.json(
          {
            error: "The database rejected this submission.",
          },
          { status: 400 },
        );
      }

      // --------------------------------------------------
      // STEP F: Return successful submission
      // --------------------------------------------------

      return Response.json(
        {
          approved: true,
          message:
            "Your refinement was validated and added to the shared type directory.",
          typeId: newTypeId,
          name: name.trim(),
          definition,
          baseType: baseType.name,
        },
        { status: 201 },
      );
    },
  ),
};
