import { useEffect, useState } from 'react';

type RequestState<T> = { status: 'loading' } | { status: 'success'; data: T } | { status: 'error'; message: string };

export function useApi<T>(url: string) {
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState<RequestState<T>>({ status: 'loading' });

    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            try {
                const response = await fetch(url, { signal: controller.signal });
                if (!response.ok) {
                    const body = await response.json().catch(() => null);
                    throw new Error(typeof body?.error === 'string' ? body.error : 'The request failed.');
                }
                const data: T = await response.json();
                if (!controller.signal.aborted) setState({ status: 'success', data });
            } catch (error) {
                if (!controller.signal.aborted) {
                    setState({ status: 'error', message: error instanceof Error ? error.message : 'The request failed.' });
                }
            }
        }

        void load();
        return () => controller.abort();
    }, [url, attempt]);

    function retry() {
        setState({ status: 'loading' });
        setAttempt((current) => current + 1);
    }

    return { state, retry };
}
