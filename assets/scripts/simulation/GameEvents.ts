export type GameEvent =
    | { type: 'notice'; message: string }
    | { type: 'unit-animation'; unitId: string; animation: string; loop: boolean };

type EventOf<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;
type Listener<T extends GameEvent['type']> = (event: EventOf<T>) => void;

export class GameEventBus {
    private readonly listeners = new Map<GameEvent['type'], Set<(event: GameEvent) => void>>();

    on<T extends GameEvent['type']>(type: T, listener: Listener<T>): () => void {
        const bucket = this.listeners.get(type) ?? new Set<(event: GameEvent) => void>();
        bucket.add(listener as (event: GameEvent) => void);
        this.listeners.set(type, bucket);
        return () => bucket.delete(listener as (event: GameEvent) => void);
    }

    emit(event: GameEvent): void {
        this.listeners.get(event.type)?.forEach((listener) => listener(event));
    }

    clear(): void {
        this.listeners.clear();
    }
}
