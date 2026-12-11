import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const SAMPLE_IMAGE_ALLOWLIST: Record<string, string> = {
  street:
    "https://lh3.googleusercontent.com/aida/ALJJyrAW_Q9t2z8E0EmjuvGxVK_RsEGMnTP_dSC8KLaHW2ruDs0-MM3ycXE2QErv4Cr-age1lhxKzUv6Cdqnil9YmoaCcgh0xdUIoRb4C899ULyGxfcjBQe4x8F16OZdep78aebtNKDT3rSJT3I5QOJcaheva6WpDGEVnnTOewDQyiWTDRgxAEjc1e1qTNIj58kj28eJHrxvGxozmqX8zreKFB366VGUzawGncOyV__Y-ZdNW8xNp8soD7PAATs0-gNCvg",
  warehouse:
    "https://lh3.googleusercontent.com/aida/ALJJyrCd93X2jzoONQoMhBXYpMWwjfrx5GX_zVCBRHEjyecTa7g5k_82BHToFhh8ye5FaH0t0tllfnjp9QqWvNMKOFYjAPZnGAnax-J4u0AUh_MFNHhdTf0k0dhFMjZqj3JaTAd6PaXrm5qRCZ1HQHjdVCoc-m75BDBD8lWU3x527qYimTKMyDDf09Uw8zc7wOXJJA-gH4QSUaRADVzu-4Etd9_cjzab6NcBg6u3U7fqwf3Trf0mydyr_zxDGlAzjTj8TTwva2nN",
  webcam:
    "https://lh3.googleusercontent.com/aida/ALJJyrCI6dcMn-f_HswXAXDj4zaf9coigPhwbql51NYXSFHCWWgx1eOXziwMT3nGWAx07KFJBjlwnsP0SbrzX8Ow5yDw0ZDtHK6gzvJcoTP06Ue_zgzCPncgARJmn8OR2O3EcnYx9eovW6M_nalbkc61Zn-KSVsYOTqQUOnb5bO4LQIYljxfFcwoEOfMQxlRoqp3ih-wral0a40RmxjHm2U3Ixssmy_XQ2yOSx5U4cucMR8OtACR9BpARudai0bD",
};

const imageCache = new Map<string, { buffer: Buffer; contentType: string }>();

async function startServer() {
  const app = express();

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", engine: "tensorflowjs-coco-ssd-local" });
  });

  // Same-origin proxy for the 3 fixed Stitch sample images so TensorFlow.js WebGL
  // can read pixel tensors directly without cross-origin canvas tainting.
  app.get("/api/sample-image/:id", async (req: Request, res: Response) => {
    const id = req.params.id;
    const targetUrl = SAMPLE_IMAGE_ALLOWLIST[id];
    if (!targetUrl) {
      res.status(404).json({ error: "Unknown sample image ID." });
      return;
    }

    const cached = imageCache.get(id);
    if (cached) {
      res.setHeader("Content-Type", cached.contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(cached.buffer);
      return;
    }

    try {
      const upstream = await fetch(targetUrl);
      if (!upstream.ok) {
        res.status(502).json({ error: "Failed to fetch sample image." });
        return;
      }
      const arrayBuf = await upstream.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const contentType = upstream.headers.get("content-type") || "image/jpeg";
      imageCache.set(id, { buffer, contentType });
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(buffer);
    } catch {
      res.status(502).json({ error: "Error fetching sample image." });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VisionTrack server listening on http://localhost:${PORT}`);
  });
}

startServer();
