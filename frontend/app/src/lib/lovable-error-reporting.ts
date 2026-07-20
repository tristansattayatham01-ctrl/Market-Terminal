/** Stub for Lovable error reporting (export was incomplete). */
export function reportLovableError(error: unknown, _meta?: Record<string, unknown>) {
  if (error) console.error("[lovable]", error);
}
