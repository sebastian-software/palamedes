/** The attributes of a popover invoker, so a question opens its answer without JavaScript. */
export function popoverTarget(
  id: string,
  action?: "show" | "hide" | "toggle",
): { popoverTarget: string; popoverTargetAction?: "show" | "hide" | "toggle" } {
  return action ? { popoverTarget: id, popoverTargetAction: action } : { popoverTarget: id };
}
