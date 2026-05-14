const IS_PROD = process.env.NODE_ENV === "production";

export function safeLog(context: string, ...args: unknown[]): void {
  if (IS_PROD) {
    console.log(`[${context}]`, "An error occurred");
    return;
  }
  console.log(`[${context}]`, ...args);
}

export function safeError(context: string, error: unknown): void {
  const message = error instanceof Error ? error.message : "Unknown error";

  if (IS_PROD) {
    console.error(`[${context}] ${message}`);
    return;
  }
  console.error(`[${context}]`, error);
}
