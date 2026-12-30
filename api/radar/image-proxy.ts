import { handleImageProxy, type ImageProxyReq, type ImageProxyRes } from "../../lib/imageProxy.js";

export default async function handler(req: ImageProxyReq, res: ImageProxyRes) {
  await handleImageProxy(req, res);
}
