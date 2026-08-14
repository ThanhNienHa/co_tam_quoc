export class CameraFeedbackGate {
    private remaining = 0;
    private priority = 0;
    private accepted = 0;
    private rejected = 0;

    admit(intensity: number, duration: number): boolean {
        const safeIntensity = Math.max(0.5, Math.min(1.5, intensity));
        if (this.remaining > 0 && safeIntensity <= this.priority + 0.04) {
            this.rejected += 1;
            return false;
        }
        this.priority = safeIntensity;
        this.remaining = Math.max(0.05, duration);
        this.accepted += 1;
        return true;
    }

    tick(dt: number): void {
        this.remaining = Math.max(0, this.remaining - Math.max(0, dt));
        if (this.remaining <= 0) this.priority = 0;
    }

    reset(): void {
        this.remaining = 0;
        this.priority = 0;
    }

    get acceptedCount(): number {
        return this.accepted;
    }

    get rejectedCount(): number {
        return this.rejected;
    }

    get activePriority(): number {
        return this.priority;
    }
}
