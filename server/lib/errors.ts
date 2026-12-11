export function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}

export function errorResponseText(error: unknown) {
    if (error instanceof Error && "responseText" in error && typeof error.responseText === "string") {
        return error.responseText;
    }
}

export function isRetryableRequestError(error: unknown): error is Error & { responseText?: string | null; retryAfterMs?: number | null } {
    return error instanceof Error && (
        ("retryable" in error && error.retryable === true) ||
        error?.name === 'AbortError' ||
        /fetch failed|network|socket|ECONNRESET|ETIMEDOUT/i.test(error?.message ?? '')
    );
}
