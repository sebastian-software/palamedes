// The part of Nuxt's `#app` the runtime plugins use, recorded for assertions.

type TestNuxtApp = {
  ssrContext?: { event: unknown };
  runWithContext<Result>(work: () => Result): Result;
};

export const recorded: { head: unknown[]; state: Map<string, unknown>; app?: TestNuxtApp } = {
  head: [],
  state: new Map(),
};

export function resetNuxtApp(): void {
  recorded.head = [];
  recorded.state = new Map();
  recorded.app = undefined;
}

export function defineNuxtPlugin<Plugin>(plugin: Plugin): Plugin {
  return plugin;
}

export function tryUseNuxtApp(): TestNuxtApp | undefined {
  return recorded.app;
}

export function useHead(input: unknown): void {
  recorded.head.push(input);
}

export function useState<Value>(key: string, init?: () => Value): { value: Value } {
  if (!recorded.state.has(key) && init) recorded.state.set(key, init());
  return { value: recorded.state.get(key) as Value };
}
