export type NodeName = string;

export interface Command<State = any> {
  goto?: NodeName;
  update?: Partial<State>;
  /** When true, the graph pauses at this node awaiting an external resume. */
  interrupt?: boolean;
  end?: boolean;
}

export const END = "__end__";

export interface NodeFunction<State = any> {
  (state: State, ctx: { name: NodeName }): Promise<Partial<State> | Command<State>>;
}

export interface GraphEdge<State = any> {
  from: NodeName;
  to: NodeName | typeof END;
}

export interface ConditionalEdge<State = any> {
  from: NodeName;
  /** Returns the next node name or END. */
  (state: State): NodeName | typeof END | Promise<NodeName | typeof END>;
}

export interface Checkpoint<State = any> {
  version: number;
  state: State;
  currentNode?: NodeName;
  pendingWrites: Record<string, unknown>;
  updatedAt: string;
}

export interface Checkpointer<State = any> {
  get(threadId: string): Promise<Checkpoint<State> | null>;
  put(threadId: string, checkpoint: Checkpoint<State>): Promise<void>;
}

export interface GraphConfig<State = any> {
  nodes: Record<NodeName, NodeFunction<State>>;
  edges: GraphEdge<State>[];
  conditionalEdges: ConditionalEdge<State>[];
  entryPoint: NodeName;
  checkpointer: Checkpointer<State>;
}

export interface RunResult<State = any> {
  state: State;
  completed: boolean;
  interruptAt?: NodeName;
  threadId: string;
}
