import { FFmpeg } from "@ffmpeg/ffmpeg";
import core from "@ffmpeg/core?url";
import wasm from "@ffmpeg/core/wasm?url";

function metadata(file) {
  const video = document.createElement("video");
  video.preload = "metadata";
  video.src = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    video.onloadedmetadata = () =>
      resolve([video.videoWidth, video.videoHeight, video.duration]);
    video.onerror = () => reject(Error("Select a playable MP4 file."));
  }).finally(() => URL.revokeObjectURL(video.src));
}

export async function compose(file, settings, signal, status) {
  const { frame, quality, script, brand, color, captions } = settings;
  const words = script
    .replace(/^(?:Video\s+)?Title:.*$/gim, "")
    .replace(/\[.*?\]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (captions !== "off" && !words.length)
    throw Error("Enter the spoken script for subtitles.");
  const [vw, vh, duration] = await metadata(file);
  if (!vw || !vh || !Number.isFinite(duration) || !duration)
    throw Error("Invalid video duration or size.");
  const long = { 480: 854, 720: 1280, 1080: 1920 }[quality];
  const [w, h] = {
    original: [vw + (vw % 2), vh + (vh % 2)],
    portrait: [quality, long],
    square: [quality, quality],
    landscape: [long, quality],
  }[frame];
  const ff = new FFmpeg();
  const stop = () => ff.terminate();
  signal.throwIfAborted();
  signal.addEventListener("abort", stop);
  try {
    status("Loading the MP4 editor…");
    await ff.load({
      coreURL: new URL(core, location.href).href,
      wasmURL: new URL(wasm, location.href).href,
    });
    await ff.writeFile("in.mp4", new Uint8Array(await file.arrayBuffer()));
    const args = ["-i", "in.mp4"];
    let filters =
      "scale=" +
      w +
      ":" +
      h +
      ":force_original_aspect_ratio=decrease:force_divisible_by=2,pad=" +
      w +
      ":" +
      h +
      ":(ow-iw)/2:(oh-ih)/2,setsar=1";
    if (brand.trim() || captions !== "off") {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      const size = Math.max(13, Math.round(Math.min(w, h) * 0.052));
      const font = "bold " + size + "px Arial, sans-serif";
      ctx.font = font;
      const groups = [];
      if (captions !== "off") {
        let lines = [""];
        for (const word of words) {
          const next = (lines.at(-1) + " " + word).trim();
          if (ctx.measureText(next).width > w * 0.87 && lines.at(-1)) {
            if (lines.length === 2) {
              groups.push(lines);
              lines = [];
            }
            lines.push(word);
          } else lines[lines.length - 1] = next;
          if (lines.join(" ").split(" ").length >= 6) {
            groups.push(lines);
            lines = [""];
          }
        }
        if (lines[0]) groups.push(lines);
      }
      if (!groups.length) groups.push([]);
      ctx.lineJoin = "round";
      const [r, g, b] = color
        .slice(1)
        .match(/../g)
        .map((n) => parseInt(n, 16));
      for (const [i, lines] of groups.entries()) {
        signal.throwIfAborted();
        ctx.clearRect(0, 0, w, h);
        if (brand.trim()) {
          ctx.textAlign = "left";
          ctx.font = "bold " + Math.round(size * 0.86) + "px Arial, sans-serif";
          ctx.lineWidth = Math.max(2, size * 0.1);
          ctx.strokeStyle =
            r * 0.299 + g * 0.587 + b * 0.114 < 135 ? "#fff" : "#10101a";
          ctx.fillStyle = color;
          ctx.strokeText(
            brand.trim(),
            w * 0.045,
            h * 0.055 + size * 0.7,
            w * 0.89,
          );
          ctx.fillText(
            brand.trim(),
            w * 0.045,
            h * 0.055 + size * 0.7,
            w * 0.89,
          );
        }
        ctx.textAlign = "center";
        ctx.font = font;
        ctx.strokeStyle = "#101014";
        ctx.lineWidth = Math.max(3, size * 0.15);
        ctx.fillStyle = captions === "yellow" ? "#ffdf36" : "#fff";
        lines.forEach((line, n) => {
          const y = h * 0.89 - (lines.length - n - 1) * size * 1.3;
          ctx.strokeText(line, w / 2, y, w * 0.9);
          ctx.fillText(line, w / 2, y, w * 0.9);
        });
        const png = await new Promise((resolve) => canvas.toBlob(resolve));
        await ff.writeFile(
          "layer" + i + ".png",
          new Uint8Array(await png.arrayBuffer()),
        );
      }
      args.push(
        "-framerate",
        String(groups.length / duration),
        "-i",
        "layer%d.png",
      );
      filters =
        "[0:v]" + filters + "[base];[base][1:v]overlay=0:0:eof_action=repeat";
    }
    status("Encoding MP4… Keep this tab open.");
    ff.on("progress", ({ progress }) => {
      if (progress >= 0 && progress <= 1)
        status("Encoding MP4… " + Math.floor(progress * 100) + "%");
    });
    const rc = await ff.exec([
      ...args,
      "-filter_complex",
      filters,
      "-map",
      "0:a?",
      "-c:a",
      "aac",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "19",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "out.mp4",
    ]);
    if (rc)
      throw Error(
        "Could not encode MP4. Try a smaller video or lower resolution.",
      );
    return new Blob([await ff.readFile("out.mp4")], { type: "video/mp4" });
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
