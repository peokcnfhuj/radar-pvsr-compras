// Strictly allow-listed image proxy for Brazilian marketplace & retail CDNs.
// Fixes Buscapé/Zoom CDN (image.zst.com.br) returning JPEG bytes mislabeled as Content-Type: image/webp.

export interface ImageProxyReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

export interface ImageProxyRes {
  status: (code: number) => ImageProxyRes;
  setHeader: (name: string, value: string) => void;
  send: (body: unknown) => void;
  end: (body?: unknown) => void;
}

const ALLOWED_IMAGE_HOSTS = new Set([
  "image.zst.com.br",
  "i.zst.com.br",
  "http2.mlstatic.com",
  "img.olx.com.br",
  "cf.shopee.com.br",
  "down-br.img.susercontent.com",
  "images.kabum.com.br",
  "images0.kabum.com.br",
  "images1.kabum.com.br",
  "images2.kabum.com.br",
  "images3.kabum.com.br",
  "images4.kabum.com.br",
  "images5.kabum.com.br",
  "images6.kabum.com.br",
  "images7.kabum.com.br",
  "images8.kabum.com.br",
  "images9.kabum.com.br",
  "americanas.vtexassets.com",
  "fastshopbr.vtexassets.com",
  "m.media-amazon.com",
]);

function detectImageMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }
  // GIF: GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "image/gif";
  return null;
}

export async function handleImageProxy(req: ImageProxyReq, res: ImageProxyRes): Promise<void> {
  if (req.method && req.method !== "GET") {
    res.status(405).send("Method not allowed");
    return;
  }

  const rawUrl = Array.isArray(req.query?.url) ? req.query?.url[0] : req.query?.url;
  if (!rawUrl || typeof rawUrl !== "string" || rawUrl.length > 600) {
    res.status(400).send("URL inválida");
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).send("URL malformada");
    return;
  }

  if (parsed.protocol !== "https:" || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())) {
    res.status(403).send("Host de imagem não permitido");
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const upstream = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: "manual",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "image/jpeg, image/png, */*;q=0.5",
      },
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      res.status(502).send("Falha ao buscar imagem");
      return;
    }

    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 2_500_000) {
      res.status(502).send("Tamanho de imagem inválido");
      return;
    }

    const buf = Buffer.from(arrayBuf);
    const realMime = detectImageMime(buf);
    if (!realMime) {
      res.status(415).send("Conteúdo não é imagem válida");
      return;
    }

    res.setHeader("Content-Type", realMime);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status(200).send(buf);
  } catch {
    res.status(502).send("Erro ao carregar imagem");
  }
}
