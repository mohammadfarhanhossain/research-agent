import {
  type GraphConfig,
  type NodeFunction,
  type GraphEdge,
  type ConditionalEdge,
  type Checkpoint,
  type RunResult,
  type Command,
  type Checkpointer,
  END,
} from "./types";

export type {
  GraphConfig,
  NodeFunction,
  GraphEdge,
  ConditionalEdge,
  Checkpoint,
  RunResult,
  Command,
  Checkpointer,
};
export { END };

const DEFAULT_STATE: any = {};

function initialState<State>(): State {
  return (DEFAULT_STATE as unknown) as State;
}

export class StateGraph<State = any> {
  private nodes: Record<string, NodeFunction<State>> = {};
  private edges: GraphEdge<State>[] = [];
  private conditionalEdges: ConditionalEdge<State>[] = [];
  private entryPoint!: string;
  private checkpointer!: Checkpointer<State>;

  static fromConfig<State>(config: GraphConfig<State>): StateGraph<State> {
    const g = new StateGraph<State>();
    g.nodes = { ...config.nodes };
    g.edges = [...config.edges];
    g.conditionalEdges = [...config.conditionalEdges];
    g.entryPoint = config.entryPoint;
    g.checkpointer = config.checkpointer;
    return g;
  }

  async run(
    inputState: State,
    threadId: string,
    opts?: { maxSteps?: number },
  ): Promise<RunResult<State>> {
    const maxSteps = opts?.maxSteps ?? 100;
    const existing = await this.checkpointer.get(threadId);

    let state: State;
    let current: string | typeof END;
    if (existing) {
      state = existing.state;
      current = (existing.currentNode as string) ?? this.entryPoint;
    } else {
      state = inputState;
      current = this.entryPoint;
    }

    let steps = 0;
    while (current !== END && steps < maxSteps) {
      steps++;
      const nodeName = current as string;      const node = this.nodes[nodeName];
      if (!node) {
        throw new Error(`No node registered for "${nodeName}"`);
      }

      const result = await node(state, { name: nodeName });

      let next: string | typeof END = END;
      let interrupt = false;

      if (this.isCommand(result)) {
        if (result.end) {
          next = END;
        } else if (result.interrupt) {
          interrupt = true;
          next = nodeName;
        } else if (result.goto) {
          next = result.goto;
        }
        if (result.update) {
          state = { ...state, ...result.update };
        }
      } else {
        state = { ...state, ...result };
        next = await this.resolveNext(nodeName, state);
      }

      await this.checkpointer.put(threadId, {
        version: 1,
        state,
        currentNode: next === END ? undefined : next,
        pendingWrites: {},
        updatedAt: new Date().toISOString(),
      } as any);

      if (interrupt) {
        return {
          state,
          completed: false,
          interruptAt: nodeName,
          threadId,
        } as RunResult<State>;
      }

      current = next;
    }

    return {
      state,
      completed: current === END,
      threadId,
    } as RunResult<State>;
  }

  async resume(threadId: string, update?: any): Promise<RunResult<State>> {
    const existing = await this.checkpointer.get(threadId);
    if (!existing) {
      throw new Error(`No checkpoint found for thread "${threadId}"`);
    }
    const merged = { ...existing.state, ...(update ?? {}) };
    await this.checkpointer.put(threadId, {
      ...existing,
      state: merged,
      updatedAt: new Date().toISOString(),
    } as any);
    return this.run(merged, threadId);
  }

  private async resolveNext(
    nodeName: string,
    state: State,
  ): Promise<string | typeof END> {
    const cond = this.conditionalEdges.find((e) => e.from === nodeName);
    if (cond) {
      const target = await cond(state);
      if (target === undefined || target === END) return END;
      return target;
    }
    const edge = this.edges.find((e) => e.from === nodeName);
    return edge ? edge.to : END;
  }

  private isCommand(result: any): result is Command<State> {
    return (
      result &&
      (result.end !== undefined ||
        result.goto !== undefined ||
        result.interrupt !== undefined)
    );
  }
}
