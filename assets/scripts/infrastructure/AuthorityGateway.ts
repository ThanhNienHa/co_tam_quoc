import {
    createAuthorityCommand,
    normalizeAuthoritySnapshot,
    type AuthorityCommandEnvelope,
    type AuthoritySnapshot,
} from '../application/AuthorityProtocol';

export type AuthorityGatewayStatus = 'disabled' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface AuthorityGatewayHandlers {
    onSnapshot: (snapshot: AuthoritySnapshot) => void;
    onStatus?: (status: AuthorityGatewayStatus) => void;
}

export interface AuthorityGatewayOptions {
    reconnectBaseMs?: number;
    reconnectMaxMs?: number;
    maxMessageBytes?: number;
    maxQueuedCommands?: number;
}

export class AuthorityGateway {
    private socket: WebSocket | null = null;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private stopped = true;
    private reconnectAttempts = 0;
    private latestSequence = -1;
    private readonly outbox: AuthorityCommandEnvelope[] = [];
    private readonly reconnectBaseMs: number;
    private readonly reconnectMaxMs: number;
    private readonly maxMessageBytes: number;
    private readonly maxQueuedCommands: number;

    constructor(
        private readonly url: string | null,
        private readonly handlers: AuthorityGatewayHandlers,
        options: AuthorityGatewayOptions = {},
    ) {
        this.reconnectBaseMs = options.reconnectBaseMs ?? 1_000;
        this.reconnectMaxMs = options.reconnectMaxMs ?? 15_000;
        this.maxMessageBytes = options.maxMessageBytes ?? 262_144;
        this.maxQueuedCommands = options.maxQueuedCommands ?? 64;
    }

    get enabled(): boolean {
        return this.url !== null;
    }

    start(): void {
        this.stop();
        this.stopped = false;
        this.latestSequence = -1;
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

    sendCommand(commandId: string, playerId: string, raw: string, sentAtMs: number): boolean {
        if (!this.enabled) return false;
        const command = createAuthorityCommand(commandId, playerId, raw, sentAtMs);
        if (!command) return false;
        const existing = this.outbox.findIndex((entry) => entry.commandId === command.commandId);
        if (existing >= 0) this.outbox.splice(existing, 1);
        this.outbox.push(command);
        while (this.outbox.length > this.maxQueuedCommands) this.outbox.shift();
        this.flushOutbox();
        return true;
    }

    private connect(status: AuthorityGatewayStatus): void {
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
            this.flushOutbox();
        };
        socket.onmessage = (message) => {
            if (socket !== this.socket || typeof message.data !== 'string' || message.data.length > this.maxMessageBytes) return;
            try {
                const snapshot = normalizeAuthoritySnapshot(JSON.parse(message.data));
                if (!snapshot || snapshot.sequence <= this.latestSequence) return;
                this.latestSequence = snapshot.sequence;
                this.handlers.onSnapshot(snapshot);
            } catch {
                // Invalid, oversized and stale frames are ignored at the infrastructure boundary.
            }
        };
        socket.onerror = () => socket.close();
        socket.onclose = () => {
            if (socket !== this.socket) return;
            this.socket = null;
            this.scheduleReconnect();
        };
    }

    private flushOutbox(): void {
        const socket = this.socket;
        if (!socket || socket.readyState !== WebSocket.OPEN) return;
        while (this.outbox.length > 0) socket.send(JSON.stringify(this.outbox.shift()));
    }

    private scheduleReconnect(): void {
        if (this.stopped) return;
        const delay = Math.min(this.reconnectMaxMs, this.reconnectBaseMs * (2 ** Math.min(this.reconnectAttempts, 5)));
        this.reconnectAttempts += 1;
        this.handlers.onStatus?.('reconnecting');
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connect('reconnecting');
        }, delay);
    }
}

export function resolveAuthorityGatewayUrl(href?: string): string | null {
    const source = href ?? (globalThis as any)?.location?.href;
    if (typeof source !== 'string') return null;
    try {
        const value = new URL(source).searchParams.get('authorityGateway');
        if (!value) return null;
        const parsed = new URL(value);
        return parsed.protocol === 'ws:' || parsed.protocol === 'wss:' ? parsed.toString() : null;
    } catch {
        return null;
    }
}
