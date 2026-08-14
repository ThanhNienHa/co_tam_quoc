import { normalizeLiveEnvelope, type LiveEvent } from '../application/LiveEvent';

export type TikTokGatewayStatus = 'disabled' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface TikTokGatewayHandlers {
    onEvent: (event: LiveEvent) => void;
    onStatus?: (status: TikTokGatewayStatus) => void;
}

export interface TikTokGatewayOptions {
    reconnectBaseMs?: number;
    reconnectMaxMs?: number;
    maxMessageBytes?: number;
}

export class TikTokGateway {
    private socket: WebSocket | null = null;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private stopped = true;
    private reconnectAttempts = 0;
    private readonly reconnectBaseMs: number;
    private readonly reconnectMaxMs: number;
    private readonly maxMessageBytes: number;

    constructor(
        private readonly url: string | null,
        private readonly handlers: TikTokGatewayHandlers,
        options: TikTokGatewayOptions = {},
    ) {
        this.reconnectBaseMs = options.reconnectBaseMs ?? 1_000;
        this.reconnectMaxMs = options.reconnectMaxMs ?? 15_000;
        this.maxMessageBytes = options.maxMessageBytes ?? 65_536;
    }

    start(): void {
        this.stop();
        this.stopped = false;
        if (!this.url) {
            this.handlers.onStatus?.('disabled');
            return;
        }
        this.connect('connecting');
    }

    stop(): void {
        this.stopped = true;
        if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
        const socket = this.socket;
        this.socket = null;
        if (socket && socket.readyState < WebSocket.CLOSING) socket.close(1000, 'client-stop');
        this.handlers.onStatus?.('disconnected');
    }

    private connect(status: TikTokGatewayStatus): void {
        if (this.stopped || !this.url) return;
        this.handlers.onStatus?.(status);
        let socket: WebSocket;
        try {
            socket = new WebSocket(this.url);
        } catch {
            this.scheduleReconnect();
            return;
        }
        this.socket = socket;
        socket.onopen = () => {
            if (socket !== this.socket) return;
            this.reconnectAttempts = 0;
            this.handlers.onStatus?.('connected');
        };
        socket.onmessage = (message) => {
            if (socket !== this.socket || typeof message.data !== 'string') return;
            if (message.data.length > this.maxMessageBytes) return;
            try {
                const payload = JSON.parse(message.data);
                normalizeLiveEnvelope(payload, Date.now()).forEach(this.handlers.onEvent);
            } catch {
                // Invalid gateway frames are ignored at the infrastructure boundary.
            }
        };
        socket.onerror = () => socket.close();
        socket.onclose = () => {
            if (socket !== this.socket) return;
            this.socket = null;
            this.scheduleReconnect();
        };
    }

    private scheduleReconnect(): void {
        if (this.stopped) return;
        const delay = Math.min(
            this.reconnectMaxMs,
            this.reconnectBaseMs * (2 ** Math.min(this.reconnectAttempts, 5)),
        );
        this.reconnectAttempts += 1;
        this.handlers.onStatus?.('reconnecting');
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connect('reconnecting');
        }, delay);
    }
}

export function resolveTikTokGatewayUrl(): string | null {
    const href = (globalThis as any)?.location?.href;
    if (typeof href !== 'string') return null;
    try {
        const value = new URL(href).searchParams.get('tiktokGateway');
        if (!value) return null;
        const parsed = new URL(value);
        return parsed.protocol === 'ws:' || parsed.protocol === 'wss:' ? parsed.toString() : null;
    } catch {
        return null;
    }
}
