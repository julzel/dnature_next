export function validPhone(phone: string) {
  return phone.length <= 30 && /^\+?[\d ()-]+$/.test(phone) && /^\d{8,15}$/.test(phone.replace(/\D/g, ""));
}
