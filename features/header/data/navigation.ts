export const headerLinks = [
  { href: "/productos", label: "Productos" },
  { href: "/nosotros", label: "Nosotros" },
  { href: "/alianzas", label: "Alianzas" },
  { href: "/preguntas-frecuentes", label: "Preguntas frecuentes" },
  { href: "/#contacto", label: "Contacto" },
] as const;

export const mobileHeaderLinks = [
  { href: "/mi-dnature", label: "Mi DNAture" },
  ...headerLinks,
] as const;
