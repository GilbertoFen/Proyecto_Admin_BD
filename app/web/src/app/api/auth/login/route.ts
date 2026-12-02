import { NextRequest, NextResponse } from "next/server";

const DEMO_EMAIL = (process.env.APP_USER_EMAIL || "usuario@meliodas.mov").toLowerCase();
const DEMO_PASSWORD = process.env.APP_USER_PASSWORD || "123456";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (email !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
      return NextResponse.json(
        { error: "Correo o contraseña incorrectos." },
        { status: 401 }
      );
    }

    const response = NextResponse.json({ ok: true, email: DEMO_EMAIL });
    response.cookies.set("meliodas_session", DEMO_EMAIL, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Solicitud inválida." },
      { status: 400 }
    );
  }
}
