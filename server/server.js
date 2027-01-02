
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";
import os from "os";
import { spawn } from "child_process";
import ffmpegPath from "ffmpeg-static";
import ffprobe from "ffprobe-static";
import rateLimit from "express-rate-limit";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const BASE_URL = process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const videoUploadDir = path.join(
  __dirname,
  "uploads",
  "videos"
);

fs.mkdirSync(videoUploadDir, {
  recursive: true,
});


const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, videoUploadDir);
  },

  filename: (req, file, cb) => {
    const uniqueName =
      `scene-${Date.now()}-${Math.round(Math.random() * 1e9)}.mp4`;

    cb(null, uniqueName);
  },
});

const videoUpload = multer({
  storage: videoStorage,

  limits: {
    fileSize: 100 * 1024 * 1024,
  },

  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "video/mp4") {
      return cb(
        new Error("Only MP4 video files are allowed.")
      );
    }

    cb(null, true);
  },
});

const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const FFMPEG_PATH = ffmpegPath;
const FFPROBE_PATH = ffprobe.path;

// Run FFmpeg or FFprobe commands
function runProcess(command, args) {
  return new Promise((resolve, reject) => {
    const process = spawn(command, args);

    let stdout = "";
    let stderr = "";

    process.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    process.stderr.on("data", (data) => {
      stderr += data.toString();

      // Keep only the most recent error information.
      if (stderr.length > 12000) {
        stderr = stderr.slice(-12000);
      }
    });

    process.on("error", reject);

    process.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(
          new Error(
            stderr || `Video processing failed with code ${code}`
          )
        );
      }
    });
  });
}

// Check whether a video contains an audio stream.
async function hasAudioStream(videoPath) {
  const result = await runProcess(FFPROBE_PATH, [
    "-v",
    "error",
    "-select_streams",
    "a:0",
    "-show_entries",
    "stream=index",
    "-of",
    "json",
    videoPath,
  ]);

  const data = JSON.parse(result.stdout || "{}");

  return Array.isArray(data.streams) && data.streams.length > 0;
}

// Convert each video to a common format.
async function normalizeVideo(inputPath, outputPath) {
  const hasAudio = await hasAudioStream(inputPath);

  const args = [
    "-y",
    "-i",
    inputPath,
  ];

  // Add silent audio when the original clip has no audio.
  if (!hasAudio) {
    args.push(
      "-f",
      "lavfi",
      "-i",
      "anullsrc=channel_layout=stereo:sample_rate=44100"
    );
  }

  args.push(
    "-map",
    "0:v:0",
    "-map",
    hasAudio ? "0:a:0" : "1:a:0",

    "-vf",
    "scale=1280:720:force_original_aspect_ratio=decrease," +
      "pad=1280:720:(ow-iw)/2:(oh-ih)/2," +
      "setsar=1,fps=30,format=yuv420p",

    "-af",
    "aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,apad",

    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "23",

    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-ar",
    "44100",
    "-ac",
    "2",

    "-shortest",
    "-movflags",
    "+faststart",
    outputPath
  );

  await runProcess(FFMPEG_PATH, args);
}
app.use(cors());
// Limit requests, then require the access code for anything that does work
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    skip: (req) => req.method !== "POST",
    message: { success: false, error: "Too many requests. Try again later." },
  })
);

app.use((req, res, next) => {
  const code = process.env.ACCESS_CODE;

  if (req.method !== "POST" || !code || req.get("x-access-code") === code) {
    return next();
  }

  res.status(401).json({ success: false, error: "Wrong or missing access code." });
});
app.use(express.json({ limit: "15mb" }));
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"))
);
app.use(express.static(path.join(__dirname, "..", "dist")));
// Server health check
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "AnimeLife AI server is running!",
    provider: "Cloudflare Workers AI",
    model: MODEL,
  });
});

// Generate anime images with optional character reference images
app.post("/generate-cloudflare-image", async (req, res) => {
  try {
    const { prompt, referenceImages = [] } = req.body;

    // Check Cloudflare credentials
    if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN) {
      return res.status(500).json({
        success: false,
        error: "Cloudflare API credentials are not configured.",
      });
    }

    // Validate prompt
    if (
      !prompt ||
      typeof prompt !== "string" ||
      !prompt.trim()
    ) {
      return res.status(400).json({
        success: false,
        error: "A valid image prompt is required.",
      });
    }

    // Validate reference images
    if (
      !Array.isArray(referenceImages) ||
      referenceImages.length > 4
    ) {
      return res.status(400).json({
        success: false,
        error: "A maximum of four reference images is allowed.",
      });
    }

    const formData = new FormData();

    formData.append("prompt", prompt.trim());
    formData.append("width", "1024");
    formData.append("height", "768");

    // Convert each Base64 image into binary data
    referenceImages.forEach((image, index) => {
      if (typeof image !== "string") {
        throw new Error("Invalid reference image format.");
      }

      const match = image.match(
        /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
      );

      if (!match) {
        throw new Error(
          `Reference image ${index + 1} has an unsupported format.`
        );
      }

      const mimeType = match[1];
      const imageBuffer = Buffer.from(match[2], "base64");

      if (!imageBuffer.length || imageBuffer.length > 2 * 1024 * 1024) {
        throw new Error(
          `Reference image ${index + 1} is empty or too large.`
        );
      }

      const imageBlob = new Blob([imageBuffer], {
        type: mimeType,
      });

      const extension =
  mimeType === "image/png"
    ? "png"
    : mimeType === "image/webp"
      ? "webp"
      : "jpg";

formData.append(
  `input_image_${index}`,
  imageBlob,
  `character-reference-${index}.${extension}`
);
    });

    console.log("AnimeLife image generation started.");
    console.log("Reference images received:", referenceImages.length);

    const cloudflareUrl =
      `https://api.cloudflare.com/client/v4/accounts/` +
      `${CLOUDFLARE_ACCOUNT_ID}/ai/run/${MODEL}`;

    const response = await fetch(cloudflareUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
      },
      // Do not set Content-Type manually.
      // fetch automatically adds the multipart boundary.
      body: formData,
    });

       const raw = await response.text();
    console.log("Cloudflare status:", response.status, "length:", raw.length);

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return res.status(502).json({
        success: false,
        error: `Cloudflare sent an unreadable reply (status ${response.status}). Try again.`,
      });
    }

    // Handle Cloudflare errors
    if (!response.ok || data.success === false) {
      console.error("Cloudflare API error:", data.errors || data);

      return res.status(500).json({
        success: false,
        error:
          data.errors?.[0]?.message ||
          "Cloudflare image generation failed.",
      });
    }

    const imageBase64 =
      typeof data.result === "string"
        ? data.result
        : data.result?.image;

    if (!imageBase64) {
      return res.status(500).json({
        success: false,
        error: "Cloudflare did not return a valid image.",
      });
    }

    console.log("AnimeLife image generated successfully!");

    return res.json({
      success: true,
      image: `data:image/png;base64,${imageBase64}`,
      provider: "Cloudflare",
      model: MODEL,
      usedReference: referenceImages.length > 0,
      referenceCount: referenceImages.length,
    });
  } catch (error) {
    console.error("Cloudflare generation error:", error);

    return res.status(500).json({
      success: false,
      error: error.message || "Image generation failed.",
    });
  }
});


app.post(
  "/upload-scene-video",
  (req, res, next) => {
    videoUpload.single("video")(req, res, (error) => {
      if (error) {
        return res.status(400).json({
          success: false,
          error: error.message,
        });
      }

      next();
    });
  },
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "Please upload an MP4 video.",
      });
    }

    const videoUrl =
      `${BASE_URL}/uploads/videos/${req.file.filename}`;

    return res.status(201).json({
      success: true,
      message: "Scene video uploaded successfully.",
      videoUrl,
      filename: req.file.filename,
    });
  }
);

   
// Burn a scene's dialogue into its clip, sharing the time between lines
// Add spoken voices and matching subtitles to a scene clip
const VOICES = ["luna", "orion", "thalia", "apollo"];
const speakerVoices = new Map(); // same character keeps the same voice

async function addSubtitles(videoPath, dialogue) {
  const lines = String(dialogue || "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return;

  const probe = async (file) => {
    const { stdout } = await runProcess(FFPROBE_PATH, [
      "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file,
    ]);
    return parseFloat(stdout);
  };
  const time = (s) =>
    new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace(".", ",");

  const base = videoPath.replace(/\.mp4$/, "");
  const audioInputs = [];
  const filters = [];
  const captions = [];
  let start = 0;

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^([^:]+):\s*(.+)$/);
    const name = match ? match[1].trim().toLowerCase() : "narrator";
    if (!speakerVoices.has(name)) {
      speakerVoices.set(name, VOICES[speakerVoices.size % VOICES.length]);
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/deepgram/aura-2-en`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: match ? match[2] : lines[i],
          speaker: speakerVoices.get(name),
        }),
      }
    );
    if (!response.ok) {
      throw new Error(`Voice generation failed: ${response.status} ${await response.text()}`);
    }

    const audioPath = `${base}-line${i}.mp3`;
    await fs.promises.writeFile(audioPath, Buffer.from(await response.arrayBuffer()));

    const length = (await probe(audioPath)) + 0.4; // short pause after each line
    captions.push(`${i + 1}\n${time(start)} --> ${time(start + length)}\n${lines[i]}\n`);
    start += length;

    audioInputs.push("-i", audioPath);
    filters.push(
      `[${i + 1}:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur=0.4[a${i}]`
    );
  }

  const videoLength = await probe(videoPath);
  const total = Math.max(videoLength, start);
  const srtPath = `${base}.srt`;
  await fs.promises.writeFile(srtPath, captions.join("\n"), "utf8");

  const safeSrt = path.relative(process.cwd(), srtPath)
    .replace(/\\/g, "/").replace(/:/g, "\\\\:").replace(/'/g, "\\\\\\'");
  const joined = lines.map((_, i) => `[a${i}]`).join("");
  const outputPath = `${base}-sub.mp4`;

  await runProcess(FFMPEG_PATH, [
    "-y", "-i", videoPath, ...audioInputs,
    "-filter_complex",
    [
      ...filters,
      `${joined}concat=n=${lines.length}:v=0:a=1,apad[a]`,
      // hold the last frame if the speech is longer than the clip
      `[0:v]tpad=stop_mode=clone:stop_duration=${Math.max(0, total - videoLength)},subtitles=${safeSrt}[v]`,
    ].join(";"),
    "-map", "[v]", "-map", "[a]", "-t", String(total),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2", outputPath,
  ]);
  await fs.promises.rename(outputPath, videoPath);
}
// Generate one complete anime movie from scene videos
app.post("/generate-complete-anime", async (req, res) => {
  let temporaryDir = null;
  let finalVideoPath = null;

  try {
    if (!FFMPEG_PATH || !FFPROBE_PATH) {
      return res.status(500).json({
        success: false,
        error: "FFmpeg or FFprobe is not available.",
      });
    }

    const { sceneVideos } = req.body;

    // Validate scene videos
    if (!Array.isArray(sceneVideos) || sceneVideos.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Please provide at least one scene video.",
      });
    }

    if (sceneVideos.length > 20) {
      return res.status(400).json({
        success: false,
        error: "A maximum of 20 scene videos is allowed.",
      });
    }

    // Resolve only videos stored in AnimeLife's uploads folder.
    const inputPaths = sceneVideos.map((videoUrl) => {
      if (typeof videoUrl !== "string") {
        throw new Error("Invalid scene video URL.");
      }

      const parsedUrl = new URL(
        videoUrl,
        `http://localhost:${PORT}`
      );

      if (!parsedUrl.pathname.startsWith("/uploads/videos/")) {
        throw new Error(
          "Only AnimeLife uploaded scene videos are allowed."
        );
      }

      const filename = path.basename(
        decodeURIComponent(parsedUrl.pathname)
      );

      if (
        !filename ||
        filename !== decodeURIComponent(
          parsedUrl.pathname.split("/").pop()
        ) ||
        !/\.mp4$/i.test(filename)
      ) {
        throw new Error("Invalid scene video filename.");
      }

      const videoPath = path.resolve(videoUploadDir, filename);

      if (
        path.dirname(videoPath) !== path.resolve(videoUploadDir) ||
        !fs.existsSync(videoPath)
      ) {
        throw new Error(`Scene video not found: ${filename}`);
      }

      const stats = fs.statSync(videoPath);

      if (!stats.isFile() || stats.size > 150 * 1024 * 1024) {
        throw new Error(
          `Scene video is invalid or too large: ${filename}`
        );
      }

      return videoPath;
    });

    // Create a temporary working folder.
    temporaryDir = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), "animelife-merge-")
    );

    console.log(
      "AnimeLife movie generation started. Scene count:",
      inputPaths.length
    );

    // Normalize every scene video.
    const normalizedPaths = [];

    for (let index = 0; index < inputPaths.length; index++) {
      const normalizedPath = path.join(
        temporaryDir,
        `scene-${index + 1}.mp4`
      );

      console.log(
        `Processing scene ${index + 1}/${inputPaths.length}`
      );

      await normalizeVideo(
        inputPaths[index],
        normalizedPath
      );

      normalizedPaths.push(normalizedPath);
            await addSubtitles(normalizedPath, req.body.dialogues?.[index]);
    }

    // Create FFmpeg concat file.
    const concatFilePath = path.join(
      temporaryDir,
      "scenes.txt"
    );

    const concatContent = normalizedPaths
      .map((videoPath) => {
        const safePath = videoPath
          .replace(/\\/g, "/")
          .replace(/'/g, "'\\''");

        return `file '${safePath}'`;
      })
      .join("\n");

    await fs.promises.writeFile(
      concatFilePath,
      concatContent,
      "utf8"
    );

    // Generate the final movie.
    const movieFilename =
      `animelife-${Date.now()}-${randomUUID()}.mp4`;

    finalVideoPath = path.join(
      videoUploadDir,
      movieFilename
    );

    await runProcess(FFMPEG_PATH, [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      concatFilePath,

      "-c",
      "copy",
      "-movflags",
      "+faststart",

      finalVideoPath,
    ]);

    if (
      !fs.existsSync(finalVideoPath) ||
      fs.statSync(finalVideoPath).size === 0
    ) {
      throw new Error("The final anime movie could not be created.");
    }

        // Mix quiet background music if server/music.mp3 exists
    const musicPath = path.resolve("music.mp3");
    if (fs.existsSync(musicPath)) {
      const mixedPath = path.join(temporaryDir, "with-music.mp4");
      await runProcess(FFMPEG_PATH, [
        "-y", "-i", finalVideoPath, "-stream_loop", "-1", "-i", musicPath,
        "-filter_complex",
        "[1:a]volume=0.15[m];[0:a][m]amix=inputs=2:duration=first:normalize=0[a]",
        "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac",
        "-movflags", "+faststart", mixedPath,
      ]);
      await fs.promises.copyFile(mixedPath, finalVideoPath);
    }
    const baseUrl =
      process.env.PUBLIC_BASE_URL ||
      `http://localhost:${PORT}`;

    const videoUrl =
      `${baseUrl}/uploads/videos/${movieFilename}`;

    console.log("Complete AnimeLife movie generated:", movieFilename);

    return res.status(201).json({
      success: true,
      message: "Your complete anime movie is ready!",
      videoUrl,
      filename: movieFilename,
      sceneCount: inputPaths.length,
    });
  } catch (error) {
    console.error("Complete anime generation error:", error);

    if (finalVideoPath && fs.existsSync(finalVideoPath)) {
      await fs.promises.unlink(finalVideoPath).catch(() => {});
    }

    return res.status(500).json({
      success: false,
      error: error.message || "Could not generate complete anime movie.",
    });
  } finally {
    // Remove temporary normalized clips.
    if (temporaryDir) {
      await fs.promises.rm(temporaryDir, {
        recursive: true,
        force: true,
      }).catch((error) => {
        console.error("Temporary folder cleanup error:", error);
      });
    }
  }
});
// Free fallback: turn a scene image into a 5-second zoom clip
app.post("/animate-scene-image", async (req, res) => {
  const match = String(req.body.image || "").match(
    /^data:image\/(?:png|jpeg|jpg|webp);base64,(.+)$/
  );

  if (!match) {
    return res.status(400).json({ success: false, error: "A scene image is required." });
  }

  const id = randomUUID();
  const imagePath = path.join(os.tmpdir(), `scene-${id}`);
  const filename = `zoom-${id}.mp4`;

  try {
    await fs.promises.writeFile(imagePath, Buffer.from(match[1], "base64"));

    await runProcess(FFMPEG_PATH, [
      "-y", "-loop", "1", "-framerate", "30", "-i", imagePath,
      "-vf",
      "scale=2560:1440:force_original_aspect_ratio=increase,crop=2560:1440," +
        "zoompan=z='1+0.0008*on':d=1:x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':s=1280x720:fps=30," +
        "format=yuv420p",
      "-t", "5", "-c:v", "libx264", "-preset", "veryfast",
      path.join(videoUploadDir, filename),
    ]);

    res.json({
      success: true,
      videoUrl: `${BASE_URL}/uploads/videos/${filename}`,
    });
  } catch (error) {
    console.error("Image animation error:", error);
    res.status(500).json({ success: false, error: "Could not animate the image." });
  } finally {
    await fs.promises.rm(imagePath, { force: true });
  }
});

app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/uploads")) return next();
  res.sendFile(path.join(__dirname, "..", "dist", "index.html"));
});
// Start AnimeLife server
// Start AnimeLife server
app.listen(PORT, () => {
  console.log("-----------------------------------");
  console.log("AnimeLife AI server is running!");
  console.log(`Server: http://localhost:${PORT}`);
  console.log("Image provider: Cloudflare Workers AI");
  console.log(`Model: ${MODEL}`);
});
