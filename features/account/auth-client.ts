type Endpoint = "sign-up/email" | "sign-in/email" | "sign-out" | "update-user";
export const sessionChannel = "dnature.session";

export async function submitAuth(endpoint: Endpoint, body: Record<string, string> = {}) {
  try {
    const response = await fetch(`/api/auth/${endpoint}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (response.status === 429) return "Demasiados intentos. Esperá un momento antes de volver a intentar.";
    if (response.ok) {
      if (endpoint !== "update-user" && typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel(sessionChannel);
        channel.postMessage("session-changed");
        channel.close();
      }
      return "";
    }
    if (response.status < 500) {
      if (endpoint === "sign-in/email") return "Revisá el correo y la contraseña e intentá de nuevo.";
      if (endpoint === "sign-up/email") return "Revisá tus datos. Si ya tenés cuenta, elegí Iniciar sesión.";
      if (endpoint === "update-user") return "Revisá tu nombre, teléfono y localidad o volvé a iniciar sesión.";
    }
  } catch {
    return "No se pudo conectar. Revisá tu conexión y volvé a intentar.";
  }
  return "Mi DNAture no está disponible en este momento. Volvé a intentar en unos minutos.";
}
