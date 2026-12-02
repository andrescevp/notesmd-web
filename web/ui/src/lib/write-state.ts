export type WriteState = "checking" | "enabled" | "disabled" | "unknown";

export function canWrite(state: WriteState): boolean {
  return state === "enabled";
}
