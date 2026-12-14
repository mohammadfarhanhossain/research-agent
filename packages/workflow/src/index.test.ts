import { describe, it, expect } from "vitest";
import { StateGraph, InMemoryCheckpointer, END } from "./index";

interface State {
  count: number;
  log: string[];
}

describe("StateGraph", () => {
  it("executes a linear graph to completion", async () => {
    const cp = new InMemoryCheckpointer<State>();
    const g = StateGraph.fromConfig<State>({
      nodes: {
        a: async (s) => ({ count: s.count + 1, log: [...s.log, "a"] }),
        b: async (s) => ({ count: s.count + 1, log: [...s.log, "b"] }),
      },
      edges: [
        { from: "a", to: "b" },
        { from: "b", to: END },
      ],
      conditionalEdges: [],
      entryPoint: "a",
      checkpointer: cp,
    });

    const res = await g.run({ count: 0, log: [] }, "t1");
    expect(res.completed).toBe(true);
    expect(res.state.count).toBe(2);
    expect(res.state.log).toEqual(["a", "b"]);
  });

  it("supports conditional edges", async () => {
    const cp = new InMemoryCheckpointer<State>();
    const g = StateGraph.fromConfig<State>({
      nodes: {
        check: async (s: State) => s,
        even: async (s: State) => ({ log: [...s.log, "even"] }),
        odd: async (s: State) => ({ log: [...s.log, "odd"] }),
      },
      edges: [],
      conditionalEdges: [
        Object.assign(
          (s: State) => (s.count % 2 === 0 ? "even" : "odd"),
          { from: "check" },
        ),
      ],
      entryPoint: "check",
      checkpointer: cp,
    } as any);

    const r1 = await g.run({ count: 2, log: [] }, "t2");
    expect(r1.state.log).toEqual(["even"]);
    const r2 = await g.run({ count: 3, log: [] }, "t3");
    expect(r2.state.log).toEqual(["odd"]);
  });

  it("interrupts and resumes", async () => {
    const cp = new InMemoryCheckpointer<State & { done?: boolean }>();
    const g = StateGraph.fromConfig<State & { done?: boolean }>({
      nodes: {
        first: async (s: State & { done?: boolean }) => ({
          count: s.count + 1,
          log: [...s.log, "first"],
        }),
        second: async (s: State & { done?: boolean }) => {
          if (!s.done) {
            return { interrupt: true, goto: "second" } as any;
          }
          return { log: [...s.log, "second"] };
        },
      },
      edges: [
        { from: "first", to: "second" },
        { from: "second", to: END },
      ],
      conditionalEdges: [],
      entryPoint: "first",
      checkpointer: cp,
    } as any);

    const r1 = await g.run({ count: 0, log: [] }, "t4");
    expect(r1.completed).toBe(false);
    expect(r1.interruptAt).toBe("second");

    const r2 = await g.resume("t4", { done: true });
    expect(r2.completed).toBe(true);
    expect(r2.state.log).toEqual(["first", "second"]);
  });
});
