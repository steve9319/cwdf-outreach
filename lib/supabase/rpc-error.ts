export type DatabaseRpcError = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
};

export type MappedRpcFailure = {
  status: number;
  body: { ok: false; error: string; code: string };
};

const BUSINESS_EXCEPTIONS: Record<string, { status: number; code: string; error: string }> = {
  forbidden: {
    status: 403,
    code: "forbidden",
    error: "You do not have permission to do that.",
  },
  confirmation_required: {
    status: 400,
    code: "confirmation_required",
    error: "Confirm this is fictitious test data before saving.",
  },
};

// Postgres errors that mean the submitted value was rejected, not that the database failed.
const VALIDATION_SQLSTATES = new Set([
  "22003", // numeric_value_out_of_range
  "22007", // invalid_datetime_format
  "22008", // datetime_field_overflow
  "22P02", // invalid_text_representation
  "23502", // not_null_violation
  "23503", // foreign_key_violation
  "23514", // check_violation
]);

export function logDatabaseRpcError(rpc: string, error: DatabaseRpcError): void {
  // `details` and `hint` can repeat a conflicting key or a rejected value.
  // Record only the SQLSTATE and the summary.
  const code = typeof error.code === "string" ? error.code : null;
  const message = typeof error.message === "string" ? error.message : null;
  console.error("database rpc failed", { rpc, code, message });
}

export function mapDatabaseRpcError(error: DatabaseRpcError, fallback: string): MappedRpcFailure {
  const code = typeof error.code === "string" ? error.code : "";
  const message = typeof error.message === "string" ? error.message.trim() : "";
  if (code === "23505") {
    return {
      status: 409,
      body: { ok: false, error: "That record conflicts with an existing one. Try saving again.", code: "conflict" },
    };
  }
  const business = code === "P0001" ? BUSINESS_EXCEPTIONS[message] : undefined;
  if (business) {
    return { status: business.status, body: { ok: false, error: business.error, code: business.code } };
  }
  if (VALIDATION_SQLSTATES.has(code)) {
    return { status: 400, body: { ok: false, error: fallback, code: "validation" } };
  }
  return { status: 500, body: { ok: false, error: fallback, code: "database" } };
}
