import type { DomainEvent } from "./domain-event";

export type DomainEventHandler<TPayload = unknown> = (
  event: DomainEvent<TPayload>,
) => Promise<void> | void;

export interface IEventBus {
  subscribe<TPayload = unknown>(eventName: string, handler: DomainEventHandler<TPayload>): () => void;
  publish<TPayload = unknown>(event: DomainEvent<TPayload>): Promise<void>;
}

export class InProcessEventBus implements IEventBus {
  private readonly handlers = new Map<string, Set<DomainEventHandler>>();

  subscribe<TPayload = unknown>(
    eventName: string,
    handler: DomainEventHandler<TPayload>,
  ): () => void {
    const bucket = this.handlers.get(eventName) ?? new Set<DomainEventHandler>();
    bucket.add(handler as DomainEventHandler);
    this.handlers.set(eventName, bucket);

    return () => {
      bucket.delete(handler as DomainEventHandler);
      if (bucket.size === 0) {
        this.handlers.delete(eventName);
      }
    };
  }

  async publish<TPayload = unknown>(event: DomainEvent<TPayload>): Promise<void> {
    const bucket = this.handlers.get(event.eventName);
    if (!bucket) return;
    for (const handler of bucket) {
      await handler(event);
    }
  }
}
