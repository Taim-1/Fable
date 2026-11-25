#!/usr/bin/env python3
"""Generate FABLE's original theme-specific offline soundtracks and PBR texture maps.

All media is generated locally from mathematical audio synthesis and procedural
material patterns. No commercial songs, samples, downloads, or filler files.
"""
from __future__ import annotations

import argparse
import json
import math
import wave
from pathlib import Path

import numpy as np
from PIL import Image

THEMES = {
    "darkNeon": {"colors": [(12, 7, 27), (91, 25, 110), (0, 210, 240), (255, 30, 190)], "key": 0, "scale": [0, 2, 3, 5, 7, 8, 10], "bpm": 92, "mood": "electric"},
    "purpleGalaxy": {"colors": [(18, 7, 43), (88, 35, 145), (180, 105, 255), (255, 205, 160)], "key": 2, "scale": [0, 2, 3, 5, 7, 9, 10], "bpm": 76, "mood": "dream"},
    "midnight": {"colors": [(4, 8, 25), (25, 42, 105), (70, 105, 220), (170, 195, 255)], "key": 7, "scale": [0, 2, 3, 5, 7, 8, 10], "bpm": 82, "mood": "night"},
    "royalGold": {"colors": [(30, 22, 10), (110, 75, 24), (212, 168, 60), (255, 229, 176)], "key": 4, "scale": [0, 2, 4, 5, 7, 9, 11], "bpm": 88, "mood": "regal"},
    "oceanBlue": {"colors": [(2, 30, 48), (0, 95, 135), (40, 175, 210), (165, 230, 240)], "key": 9, "scale": [0, 2, 4, 5, 7, 9, 11], "bpm": 72, "mood": "water"},
    "crimsonBlood": {"colors": [(29, 3, 12), (105, 10, 35), (190, 28, 50), (245, 125, 95)], "key": 5, "scale": [0, 1, 3, 5, 7, 8, 10], "bpm": 90, "mood": "suspense"},
    "emeraldForest": {"colors": [(5, 24, 17), (24, 83, 55), (55, 145, 100), (190, 225, 150)], "key": 11, "scale": [0, 2, 3, 5, 7, 9, 10], "bpm": 74, "mood": "forest"},
    "cyberpunk": {"colors": [(15, 15, 22), (82, 30, 100), (15, 205, 220), (255, 225, 20)], "key": 1, "scale": [0, 2, 3, 5, 7, 8, 10], "bpm": 100, "mood": "pulse"},
    "sunset": {"colors": [(55, 15, 35), (175, 60, 65), (255, 125, 60), (255, 205, 115)], "key": 8, "scale": [0, 2, 4, 5, 7, 9, 11], "bpm": 84, "mood": "warm"},
    "iceCrystal": {"colors": [(8, 28, 50), (30, 105, 155), (95, 190, 220), (225, 250, 255)], "key": 3, "scale": [0, 2, 4, 6, 7, 9, 11], "bpm": 70, "mood": "crystal"},
}


def midi_freq(note):
    return 440.0 * np.power(2.0, (np.asarray(note) - 69.0) / 12.0)


def write_pcm(path: Path, sample_rate: int, chunks) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload_size = 0
    with wave.open(str(path), "wb") as output:
        output.setnchannels(2)
        output.setsampwidth(2)
        output.setframerate(sample_rate)
        for frames in chunks:
            pcm = (np.clip(np.asarray(frames, dtype=np.float32), -0.96, 0.96) * 32767.0).astype("<i2", copy=False)
            payload = pcm.tobytes()
            output.writeframesraw(payload)
            payload_size += len(payload)
        output.writeframes(b"")
    return payload_size + 44


def make_music(theme_id: str, spec: dict, path: Path, seconds: int, sample_rate: int, seed: int) -> dict:
    beat = 60.0 / spec["bpm"]
    step = beat / 2.0
    key = 45 + spec["key"]
    scale = np.asarray(spec["scale"], dtype=np.int64)
    progressions = [[0, 5, 3, 4], [0, 3, 5, 4], [0, 4, 5, 3], [0, 2, 5, 4]]
    progression = np.asarray(progressions[seed % len(progressions)], dtype=np.int64)
    patterns = np.asarray([0, 2, 4, 5, 4, 2, 1, 4, 0, 2, 5, 4, 6, 4, 2, 1], dtype=np.int64)
    rng = np.random.default_rng(seed)
    total_frames = seconds * sample_rate
    chunk_frames = 10 * sample_rate
    chunks = []

    for offset in range(0, total_frames, chunk_frames):
        count = min(chunk_frames, total_frames - offset)
        t = (offset + np.arange(count, dtype=np.float64)) / sample_rate
        chord_slot = np.floor(t / 18.0).astype(np.int64)
        degree = progression[chord_slot % len(progression)]
        chord_root = scale[degree] + key
        detune = (seed % 5 - 2) * 0.0018

        pad = np.zeros(count, dtype=np.float64)
        for interval, level, direction in [(0, .095, -1), (7, .058, 1), (12, .036, -1), (16, .022, 1)]:
            phase = 2 * np.pi * midi_freq(chord_root + interval) * (1 + detune * direction) * t
            pad += level * (np.sin(phase) + .19 * np.sin(phase * 2.003 + .4))
        pad *= (.82 + .12 * np.sin(2 * np.pi * t / 13.0 + seed)) * (.9 + .1 * np.sin(2 * np.pi * t / 7.1 + seed * .3))

        bass_phase = 2 * np.pi * midi_freq(chord_root - 12) * t
        beat_phase = np.mod(t, beat)
        bass = .105 * np.sin(bass_phase) * (.58 + .42 * np.exp(-beat_phase * 2.4))

        step_index = np.floor(t / step).astype(np.int64)
        step_age = np.mod(t, step)
        pattern = patterns[step_index % len(patterns)]
        arp_note = key + 12 + scale[(pattern + degree) % len(scale)]
        arp_phase = 2 * np.pi * midi_freq(arp_note) * t
        pluck = .074 * np.exp(-step_age * (5.0 + seed % 4)) * (np.sin(arp_phase) + .22 * np.sin(arp_phase * 2.01))

        bell_period = beat * (3.0 + seed % 3)
        bell_age = np.mod(t + seed * .173, bell_period)
        bell_index = np.floor((t + seed * .173) / bell_period).astype(np.int64)
        bell_degree = scale[(bell_index * 2 + seed) % len(scale)]
        bell = .035 * np.exp(-bell_age * 2.8) * np.sin(2 * np.pi * midi_freq(key + 24 + bell_degree) * t)

        noise_points = rng.normal(0, 1, max(2, count // 420 + 2))
        noise_positions = np.linspace(0, max(0, count - 1), len(noise_points))
        smooth_noise = np.interp(np.arange(count), noise_positions, noise_points)
        air = .018 * smooth_noise * (.65 + .35 * np.sin(2 * np.pi * t / 21.0 + seed))
        mono = pad + bass + pluck + bell + air

        absolute = offset + np.arange(count)
        fade_frames = int(sample_rate * 2.5)
        fade_in = np.minimum(1.0, absolute / max(1, fade_frames))
        fade_out = np.minimum(1.0, (total_frames - 1 - absolute) / max(1, fade_frames))
        mono *= np.minimum(fade_in, fade_out)

        stereo_width = .08 + .04 * np.sin(2 * np.pi * t / 17.0 + seed)
        chunks.append(np.column_stack((mono * (0.92 + stereo_width) * .86, mono * (0.92 - stereo_width) * .86)))

    size_bytes = write_pcm(path, sample_rate, chunks)
    return {
        "theme": theme_id,
        "path": path.relative_to(path.parents[1]).as_posix(),
        "sample_rate_hz": sample_rate,
        "channels": 2,
        "bit_depth": 16,
        "duration_seconds": seconds,
        "size_bytes": size_bytes,
        "bpm": spec["bpm"],
        "description": f"Original {spec['mood']} cinematic ambient score",
    }


def fractal_noise(size: int, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    result = np.zeros((size, size), dtype=np.float32)
    total = 0.0
    for octave, weight in [(8, .38), (16, .25), (32, .17), (64, .11), (128, .06), (256, .03)]:
        grid = rng.random((octave, octave), dtype=np.float32)
        image = Image.fromarray(np.uint8(grid * 255), mode="L").resize((size, size), Image.Resampling.BICUBIC)
        result += np.asarray(image, dtype=np.float32) / 255.0 * weight
        total += weight
    return result / total


def save_webp(array: np.ndarray, path: Path, quality: int = 90) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    mode = "L" if array.ndim == 2 else "RGB"
    image = Image.fromarray(np.uint8(np.clip(array, 0, 255)), mode=mode)
    image.save(path, "WEBP", quality=quality, method=4)
    return path.stat().st_size


def make_textures(theme_id: str, spec: dict, folder: Path, size: int, seed: int) -> list[dict]:
    base, mid, accent, highlight = spec["colors"]
    noise = fractal_noise(size, seed)
    rng = np.random.default_rng(seed + 700)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    nx, ny = x / max(1, size - 1), y / max(1, size - 1)
    angle = np.arctan2(ny - .5, nx - .5)
    radius = np.sqrt((nx - .5) ** 2 + (ny - .5) ** 2)

    if spec["mood"] in ("dream", "night", "crystal"):
        motif = .5 + .5 * np.sin(radius * 92 + noise * 7 + np.sin(angle * 7) * 2)
    elif spec["mood"] in ("water", "warm"):
        motif = .5 + .5 * np.sin(ny * 85 + np.sin(nx * 31 + noise * 4) * 5)
    elif spec["mood"] in ("regal", "electric", "pulse"):
        motif = .5 + .5 * np.sin((nx + ny) * 90 + np.sin(angle * 5) * 3)
    else:
        motif = .5 + .5 * np.sin((nx * 17 + np.sin(ny * 21)) * 8 + noise * 4)

    grain = rng.normal(0, .035, (size, size)).astype(np.float32)
    veins = np.clip((motif - .78) * 4.8, 0, 1)
    height = np.clip(.42 + noise * .30 + motif * .17 + grain + veins * .13, 0, 1)
    color_mix = np.clip(.13 + noise * .46 + motif * .23 + veins * .18, 0, 1)
    palette = np.asarray([base, mid, accent, highlight], dtype=np.float32)
    rgb = np.zeros((size, size, 3), dtype=np.float32)
    for channel in range(3):
        rgb[:, :, channel] = np.interp(color_mix, [0.0, .34, .70, 1.0], palette[:, channel])
    rgb += grain[:, :, None] * 42
    rgb += veins[:, :, None] * (np.asarray(highlight, dtype=np.float32) - rgb) * .38
    albedo = np.clip(rgb, 0, 255)

    dx = np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)
    dy = np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)
    nxn, nyn, nz = -dx * 3.6, -dy * 3.6, np.ones_like(height)
    length = np.sqrt(nxn * nxn + nyn * nyn + nz * nz)
    normal = np.stack(((nxn / length + 1) * 127.5, (nyn / length + 1) * 127.5, (nz / length + 1) * 127.5), axis=-1)
    roughness = np.clip((.72 - veins * .38 + (noise - .5) * .26) * 255, 18, 245)
    glow = np.clip(veins * .82 + np.maximum(0, motif - .9) * 1.7, 0, 1)
    emissive = np.stack([glow * accent[c] * 1.05 + glow * highlight[c] * .34 for c in range(3)], axis=-1)

    entries = []
    for name, data, quality in [("albedo", albedo, 92), ("normal", normal, 89), ("roughness", roughness, 88), ("emissive", emissive, 89)]:
        target = folder / f"{theme_id}-{name}.webp"
        size_bytes = save_webp(data, target, quality)
        entries.append({
            "theme": theme_id,
            "map": name,
            "path": target.relative_to(target.parents[1]).as_posix(),
            "size_bytes": size_bytes,
            "resolution": f"{size}x{size}",
        })
    return entries


def make_ambience(theme_id: str, spec: dict, path: Path, seconds: int, sample_rate: int, seed: int) -> dict:
    rng = np.random.default_rng(seed + 1200)
    frequency = [55, 73.42, 82.41, 98, 110, 123.47, 146.83, 164.81, 196, 220][seed % 10]
    total_frames = seconds * sample_rate
    chunk_frames = 10 * sample_rate
    chunks = []
    for offset in range(0, total_frames, chunk_frames):
        count = min(chunk_frames, total_frames - offset)
        frame = offset + np.arange(count, dtype=np.float64)
        t = frame / sample_rate
        slow = .55 + .45 * np.sin(2 * np.pi * t / (7.5 + seed % 4) + seed)
        drone = .055 * np.sin(2 * np.pi * frequency * t) + .022 * np.sin(2 * np.pi * frequency * 1.503 * t + .5)
        noise_points = rng.normal(0, .012, max(2, count // 500 + 2))
        noise_positions = np.linspace(0, max(0, count - 1), len(noise_points))
        airy = np.interp(np.arange(count), noise_positions, noise_points)
        shimmer_frequency = frequency * (2.0 + seed % 3 * .5)
        shimmer = .012 * np.sin(2 * np.pi * shimmer_frequency * t + np.sin(t * .17 + seed))
        signal = (drone + airy + shimmer) * slow
        fade = np.minimum(1.0, frame / sample_rate)
        fade = np.minimum(fade, (total_frames - 1 - frame) / sample_rate)
        signal *= np.clip(fade, 0, 1)
        chunks.append(np.column_stack((signal * (0.95 + .04 * np.sin(t * .11 + seed)), signal * (0.95 - .04 * np.sin(t * .11 + seed)))))
    size_bytes = write_pcm(path, sample_rate, chunks)
    return {
        "theme": theme_id,
        "path": path.relative_to(path.parents[1]).as_posix(),
        "sample_rate_hz": sample_rate,
        "channels": 2,
        "bit_depth": 16,
        "duration_seconds": seconds,
        "size_bytes": size_bytes,
    }


def verify_pack(root: Path, manifest: dict, minimum_bytes: int = 260_000_000) -> None:
    expected = len(THEMES)
    if len(manifest["music"]) != expected or len(manifest["ambience"]) != expected or len(manifest["textures"]) != expected * 4:
        raise SystemExit("The offline media pack is incomplete.")
    for entry in manifest["music"] + manifest["ambience"]:
        path = root / entry["path"]
        if not path.is_file() or path.stat().st_size != entry["size_bytes"]:
            raise SystemExit(f"Missing or truncated audio file: {path}")
        with wave.open(str(path), "rb") as audio:
            if audio.getnchannels() != 2 or audio.getsampwidth() != 2 or audio.getframerate() != entry["sample_rate_hz"]:
                raise SystemExit(f"Invalid PCM audio format: {path}")
            if abs(audio.getnframes() / audio.getframerate() - entry["duration_seconds"]) > .01:
                raise SystemExit(f"Invalid audio duration: {path}")
    for entry in manifest["textures"]:
        path = root / entry["path"]
        if not path.is_file() or path.stat().st_size < 10_000:
            raise SystemExit(f"Missing or suspiciously small texture file: {path}")
        with Image.open(path) as image:
            if image.size != tuple(map(int, entry["resolution"].split("x"))):
                raise SystemExit(f"Invalid texture dimensions: {path}")
    manifest["total_bytes"] = sum(item["size_bytes"] for group in (manifest["music"], manifest["ambience"], manifest["textures"]) for item in group)
    manifest["total_mib"] = round(manifest["total_bytes"] / (1024 * 1024), 2)
    if manifest["total_bytes"] < minimum_bytes:
        raise SystemExit(f"Offline media pack is only {manifest['total_mib']} MiB; expected at least {minimum_bytes / (1024 * 1024):.1f} MiB.")
    (root / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="public/packs")
    parser.add_argument("--texture-size", type=int, default=2048)
    parser.add_argument("--music-seconds", type=int, default=150)
    parser.add_argument("--ambience-seconds", type=int, default=15)
    parser.add_argument("--sample-rate", type=int, default=44100)
    parser.add_argument("--seed", type=int, default=20261125)
    parser.add_argument("--minimum-bytes", type=int, default=260_000_000)
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    root = Path(args.output).resolve()
    root.mkdir(parents=True, exist_ok=True)
    manifest_path = root / "manifest.json"
    if args.verify_only:
        if not manifest_path.is_file():
            raise SystemExit("Offline media manifest is missing.")
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        verify_pack(root, manifest, args.minimum_bytes)
        print(f"Verified {manifest['total_mib']} MiB of theme-specific FABLE offline media.")
        return

    music_folder, ambience_folder, texture_folder = root / "music", root / "ambience", root / "textures"
    manifest = {
        "format_version": 1,
        "generated_by": "FABLE Original Procedural Media Pack",
        "license": "Original mathematical synthesis and procedural textures generated for FABLE",
        "music": [], "ambience": [], "textures": [],
    }
    for index, (theme_id, spec) in enumerate(THEMES.items()):
        print(f"Generating {theme_id}: original cinematic soundtrack...", flush=True)
        manifest["music"].append(make_music(theme_id, spec, music_folder / f"{theme_id}.wav", args.music_seconds, args.sample_rate, args.seed + index * 17))
        print(f"Generating {theme_id}: ambient loop...", flush=True)
        manifest["ambience"].append(make_ambience(theme_id, spec, ambience_folder / f"{theme_id}.wav", args.ambience_seconds, args.sample_rate, args.seed + index * 23))
        print(f"Generating {theme_id}: four 2K PBR texture maps...", flush=True)
        manifest["textures"].extend(make_textures(theme_id, spec, texture_folder, args.texture_size, args.seed + index * 97))
    verify_pack(root, manifest, args.minimum_bytes)
    print(json.dumps({
        "total_bytes": manifest["total_bytes"],
        "total_mib": manifest["total_mib"],
        "music_tracks": len(manifest["music"]),
        "ambience_loops": len(manifest["ambience"]),
        "texture_maps": len(manifest["textures"]),
    }, indent=2))


if __name__ == "__main__":
    main()
