import type { Awaitable } from "../types.js";

type Dep = Set<ReactiveEffect>;

export type ReactiveEffect = (() => unknown) & {
  deps?: Dep[];
};

const targetMap = new WeakMap<object, Map<PropertyKey, Dep>>();
const reactiveMap = new WeakMap<object, object>();

const effectStack: ReactiveEffect[] = [];
let activeEffect: ReactiveEffect | null = null;

const cleanupEffect = (effectFn: ReactiveEffect) => {
  const { deps } = effectFn;
  if (deps) {
    deps.forEach((dep) => {
      dep.delete(effectFn);
    });
    deps.length = 0;
  }
};

const createDep = (effects?: Dep): Dep => {
  const dep: Dep = effects ?? new Set();
  return dep;
};

const track = (target: object, key: PropertyKey) => {
  if (!activeEffect) {
    return;
  }

  let depsMap = targetMap.get(target);
  if (!depsMap) {
    depsMap = new Map();
    targetMap.set(target, depsMap);
  }

  let dep = depsMap.get(key);
  if (!dep) {
    dep = createDep();
    depsMap.set(key, dep);
  }

  if (!dep.has(activeEffect)) {
    dep.add(activeEffect);
    if (!activeEffect.deps) {
      activeEffect.deps = [];
    }
    activeEffect.deps.push(dep);
  }
};

const trigger = (target: object, key: PropertyKey) => {
  const depsMap = targetMap.get(target);
  if (!depsMap) {
    return;
  }

  const dep = depsMap.get(key);
  if (!dep) {
    return;
  }

  const effectsToRun = new Set(dep);
  effectsToRun.forEach((effectFn) => {
    effectFn();
  });
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const toReactive = <T extends object>(value: T): T => {
  const existingProxy = reactiveMap.get(value);
  if (existingProxy) {
    return existingProxy as T;
  }

  const proxy = new Proxy(value as Record<PropertyKey, unknown>, {
    get(target, key, receiver) {
      const result = Reflect.get(target, key, receiver);
      track(target, key);

      if (isObject(result)) {
        return toReactive(result);
      }

      return result;
    },
    set(target, key, value, receiver) {
      const oldValue = Reflect.get(target, key, receiver);
      const result = Reflect.set(target, key, value, receiver);

      if (oldValue !== value) {
        trigger(target, key);
      }

      return result;
    },
    deleteProperty(target, key) {
      const hadKey = Object.prototype.hasOwnProperty.call(target, key);
      const result = Reflect.deleteProperty(target, key);

      if (hadKey && result) {
        trigger(target, key);
      }

      return result;
    }
  });

  reactiveMap.set(value, proxy);
  return proxy as T;
};

export const reactive = <T extends object>(target: T): T => {
  if (!isObject(target)) {
    throw new TypeError("reactive() expects an object");
  }

  return toReactive(target);
};

export const effect = (fn: () => unknown): (() => void) => {
  const reactiveEffect: ReactiveEffect = function runner() {
    cleanupEffect(reactiveEffect);
    activeEffect = reactiveEffect;
    effectStack.push(reactiveEffect);

    try {
      return fn();
    } finally {
      effectStack.pop();
      activeEffect = effectStack[effectStack.length - 1] ?? null;
    }
  };

  reactiveEffect.deps = [];
  reactiveEffect();

  return () => {
    cleanupEffect(reactiveEffect);
  };
};

export const computed = <T>(getter: () => T): { readonly value: T } => {
  let cached: T;
  let dirty = true;

  const runner = effect(() => {
    cached = getter();
    dirty = false;
  });

  return {
    get value() {
      if (dirty) {
        runner();
      }
      return cached!;
    }
  };
};

export const watch = <T>(
  getter: () => T,
  callback: (newValue: T, oldValue: T | undefined) => Awaitable<void>
): (() => void) => {
  let oldValue: T | undefined;
  let initialized = false;

  const stop = effect(() => {
    const newValue = getter();
    if (!initialized) {
      oldValue = newValue;
      initialized = true;
      return;
    }

    Promise.resolve(callback(newValue, oldValue)).catch((error) => {
      // eslint-disable-next-line no-console
      console.error("watch callback error", error);
    });
    oldValue = newValue;
  });

  return stop;
};

export const pauseTracking = (): void => {
  activeEffect = null;
};
