export type SelectOption<Value extends string = string> = {
  value: Value;
  label: string;
  disabled?: boolean;
  /** Alternative names included in autocomplete matching. */
  aliases?: readonly string[];
};

export function searchableLabel(label: string) {
  return label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
}

export function selectPopupPosition(trigger: HTMLElement) {
  const rect = trigger.getBoundingClientRect();
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const bottom = top + (viewport?.height ?? innerHeight);
  const minWidth = parseFloat(getComputedStyle(trigger).getPropertyValue("--select-popup-min-width")) || 0;
  const width = Math.min(Math.max(rect.width, minWidth), innerWidth - 16);
  const gap = 12;
  const below = bottom - rect.bottom - gap - 8;
  const above = rect.top - top - gap - 8;
  const openAbove = below < Math.min(240, above);
  return { left: Math.max(8, Math.min(rect.left, innerWidth - width - 8)), width,
    top: openAbove ? undefined : rect.bottom + gap,
    bottom: openAbove ? innerHeight - rect.top + gap : undefined,
    maxHeight: Math.max(48, Math.min(320, openAbove ? above : below)),
  };
}
