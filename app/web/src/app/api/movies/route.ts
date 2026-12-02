import { NextRequest, NextResponse } from "next/server";
import { getForYouBySegment, searchMovies } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const segmentIdParam = searchParams.get("segmentId");

    if (segmentIdParam) {
      const segmentId = Number(segmentIdParam);
      if (!Number.isInteger(segmentId) || segmentId <= 0) {
        return NextResponse.json(
          { error: "segmentId inválido" },
          { status: 400 }
        );
      }
      const forYou = await getForYouBySegment(segmentId);
      return NextResponse.json({ forYou });
    }

    const query = searchParams.get("q") ?? "";
    const genre = searchParams.get("genre") ?? "all";
    const minRating = Number(searchParams.get("minRating") ?? "0") || 0;
    const sortBy = searchParams.get("sortBy") ?? "rating";
    const limit = Number(searchParams.get("limit") ?? "25") || 25;

    const movies = await searchMovies({
      query,
      genre,
      minRating,
      sortBy,
      limit,
    });

    return NextResponse.json({ movies });
  } catch (error) {
    console.error("Error en /api/movies:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las películas." },
      { status: 500 }
    );
  }
}
