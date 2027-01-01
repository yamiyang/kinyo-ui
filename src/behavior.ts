// Install per-instance behavior. Preserve lazy getters (e.g. disabled and numeric
// bounds) so that they always read the latest committed props, including after a move.
export function behavior<T extends object, B extends object>(target: T, hooks: B & ThisType<T & B>): T & B {
  Object.defineProperties(target, Object.getOwnPropertyDescriptors(hooks));
  return target as T & B;
}
