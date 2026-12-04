import { NextResponse } from "next/server";
import { getMovieById } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const movieId = Number(id);
    if (!Number.isInteger(movieId) || movieId <= 0) {
      return NextResponse.json({ error: "movie_id inválido" }, { status: 400 });
    }

    const movie = await getMovieById(movieId);
    if (!movie) {
      return NextResponse.json(
        { error: "Película no encontrada" },
        { status: 404 }
      );
    }

    return NextResponse.json({ movie });
  } catch (error) {
    console.error("Error en /api/movies/[id]:", error);
    return NextResponse.json(
      { error: "No se pudo cargar el detalle de la película." },
      { status: 500 }
    );
  }
}
