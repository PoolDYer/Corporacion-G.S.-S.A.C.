import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_FILENAME_REGEX = /^(?:claro|oscuro|pwa)-[0-9a-f-]{36}\.(png|jpg|webp|svg)$/i;

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

function getUploadsRoot(): string {
  const configured = process.env.UPLOADS_DIR?.trim() || ".work/uploads";
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ socioId: string; filename: string }> },
) {
  const { socioId, filename } = await context.params;
  if (!UUID_REGEX.test(socioId)) {
    return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
  }
  const match = SAFE_FILENAME_REGEX.exec(filename);
  if (!match) {
    return NextResponse.json({ error: "Nombre de archivo inválido." }, { status: 400 });
  }

  const ext = match[1]!.toLowerCase();
  const mimeType = MIME_BY_EXT[ext] ?? "application/octet-stream";
  const filePath = path.join(getUploadsRoot(), "logos", socioId, filename);

  try {
    const data = await fs.readFile(filePath);
    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        // Defensa en profundidad OWASP para SVG: impide ejecución de scripts incluso si se abre directo
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return NextResponse.json({ error: "Logotipo no encontrado." }, { status: 404 });
  }
}
