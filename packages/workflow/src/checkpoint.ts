import { type Checkpointer, type Checkpoint } from "./types";

export class InMemoryCheckpointer<State = any> implements Checkpointer<State> {
  private store = new Map<string, Checkpoint<State>>();

  async get(threadId: string): Promise<Checkpoint<State> | null> {
    return this.store.get(threadId) ?? null;
  }

  async put(threadId: string, checkpoint: Checkpoint<State>): Promise<void> {
    this.store.set(threadId, { ...checkpoint, updatedAt: new Date().toISOString() });
  }
}
