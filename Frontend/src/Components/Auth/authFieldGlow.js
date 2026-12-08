const fieldGlowTimers = new WeakMap();

export function triggerAuthFieldGlow(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const field = target.closest(".auth-field, .signin-field, .signup-employee-id");
  if (!field) return;

  const previousTimer = fieldGlowTimers.get(field);
  if (previousTimer !== undefined) window.clearTimeout(previousTimer);

  field.classList.remove("is-input-updating");
  void field.offsetWidth;
  field.classList.add("is-input-updating");

  fieldGlowTimers.set(field, window.setTimeout(() => {
    field.classList.remove("is-input-updating");
    fieldGlowTimers.delete(field);
  }, 720));
}
