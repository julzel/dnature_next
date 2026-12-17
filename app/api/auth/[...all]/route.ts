import { withAccounts } from "@/features/account/server/database";

async function handleAuth(request: Request) {
  try {
    const response = await withAccounts(({ auth }) => auth.handler(request));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return Response.json({ message: "El acceso no está disponible. Intentá de nuevo." }, { status: 503 });
  }
}

export { handleAuth as GET, handleAuth as POST };
