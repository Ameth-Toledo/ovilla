#!/usr/bin/env python3
"""Genera js/works-data.js a partir de assets/works, sin dependencias de Node.

Uso:
  python3 tools/generate-works.py --optimize   # regenera webp/mp4/posters y el manifiesto
  python3 tools/generate-works.py              # solo regenera el manifiesto

Los originales en assets/works nunca se modifican. Las copias optimizadas van a
assets/optimized/<slug>/. Si ffmpeg/ffprobe no están, se usan los originales.
"""
import argparse
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets' / 'works'
OPTIMIZED = ROOT / 'assets' / 'optimized'
OUTPUT = ROOT / 'js' / 'works-data.js'
IMAGE_EXT = {'.jpg', '.jpeg', '.png', '.webp', '.avif'}
VIDEO_EXT = {'.mp4', '.webm', '.mov'}
SOF = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}
MINOR = {'de', 'del', 'la', 'el', 'los', 'las', 'y', 'a', 'al', 'en', 'con', 'por', 'para'}


def has(command):
    return subprocess.run(['which', command], capture_output=True).returncode == 0


def run(command):
    subprocess.run(command, check=True, capture_output=True)


def title_from_folder(name):
    words = re.split(r'[_\-\s]+', name.strip())
    result = []
    for index, word in enumerate(words):
        lower = word.lower()
        if index and lower in MINOR:
            result.append(lower)
        elif re.fullmatch(r'[a-z]\d+', lower):
            result.append(lower.upper())
        else:
            result.append(lower.capitalize())
    return ' '.join(result)


def slug_from_folder(name):
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', name.lower())).strip('-')


def rel(path):
    return path.relative_to(ROOT).as_posix()


def jpeg_size(path):
    with open(path, 'rb') as handle:
        data = handle.read()
    index = 2
    while index < len(data) - 9:
        if data[index] != 0xFF:
            index += 1
            continue
        marker = data[index + 1]
        index += 2
        if marker in (0xD8, 0xD9) or 0xD0 <= marker <= 0xD7:
            continue
        length = int.from_bytes(data[index:index + 2], 'big')
        if marker in SOF:
            return int.from_bytes(data[index + 5:index + 7], 'big'), int.from_bytes(data[index + 3:index + 5], 'big')
        index += length
    return 0, 0


def image_size(path):
    if path.suffix.lower() in {'.jpg', '.jpeg'}:
        return jpeg_size(path)
    if has('ffprobe'):
        probe = subprocess.run(
            ['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height',
             '-of', 'csv=p=0:s=x', str(path)], capture_output=True, text=True)
        parts = probe.stdout.strip().split('x')
        if len(parts) == 2 and parts[0].isdigit():
            return int(parts[0]), int(parts[1])
    return 0, 0


def video_info(path):
    if not has('ffprobe'):
        return 0, 0, 0
    probe = subprocess.run(
        ['ffprobe', '-v', 'error', '-select_streams', 'v:0',
         '-show_entries', 'format=duration:stream=width,height',
         '-of', 'json', str(path)], capture_output=True, text=True)
    try:
        data = json.loads(probe.stdout)
        stream = data['streams'][0]
        return stream.get('width', 0), stream.get('height', 0), round(float(data['format']['duration']), 2)
    except (KeyError, IndexError, ValueError, json.JSONDecodeError):
        return 0, 0, 0


def scale_size(width, height, max_width):
    if not width or not height or width <= max_width:
        return width, height
    new_width = max_width
    new_height = round(height * max_width / width)
    return new_width, new_height - (new_height % 2)


def optimize_image(source, target, width):
    if has('ffmpeg'):
        run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(source),
             '-vf', "scale='min(%d,iw)':-2" % width, '-q:v', '5', str(target)])
    elif has('magick'):
        run(['magick', str(source), '-resize', '%dx' % width, str(target)])
    else:
        return source
    return target


def optimize_video(source, target, poster, width):
    if not has('ffmpeg'):
        return source, None
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(source),
         '-vf', "scale='min(%d,iw)':-2" % width,
         '-c:v', 'libx264', '-crf', '30', '-preset', 'slow',
         '-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart', str(target)])
    run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', '1', '-i', str(source),
         '-frames:v', '1', '-vf', "scale='min(%d,iw)':-2" % width,
         '-q:v', '5', str(poster)])
    return target, poster


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--optimize', action='store_true', help='genera copias webp/mp4/posters')
    args = parser.parse_args()

    works = []
    for folder in sorted(p for p in SOURCE.iterdir() if p.is_dir()):
        title = title_from_folder(folder.name)
        slug = slug_from_folder(folder.name)
        destination = OPTIMIZED / slug
        if args.optimize:
            destination.mkdir(parents=True, exist_ok=True)

        photos, videos = [], []
        for source in sorted(folder.iterdir()):
            if source.suffix.lower() in IMAGE_EXT:
                width, height = image_size(source)
                target = OPTIMIZED / slug / (source.stem + '.webp')
                final = source
                if args.optimize:
                    final = optimize_image(source, target, 1200)
                elif target.exists():
                    final = target
                if final != source:
                    width, height = scale_size(width, height, 1200)
                photos.append({
                    'src': rel(final),
                    'w': width,
                    'h': height,
                    'alt': f'{title} — fotografía {len(photos) + 1} del trabajo'
                })
            elif source.suffix.lower() in VIDEO_EXT:
                width, height, duration = video_info(source)
                target = OPTIMIZED / slug / (source.stem + '.mp4')
                poster_target = OPTIMIZED / slug / (source.stem + '-poster.webp')
                final, poster = source, None
                if args.optimize:
                    final, poster = optimize_video(source, target, poster_target, 360)
                elif target.exists():
                    final = target
                    poster = poster_target if poster_target.exists() else None
                if final != source:
                    width, height = scale_size(width, height, 360)
                videos.append({
                    'src': rel(final),
                    'poster': rel(poster) if poster else None,
                    'w': width,
                    'h': height,
                    'duration': duration,
                    'alt': f'{title} — video {len(videos) + 1} del trabajo'
                })

        if not photos and not videos:
            continue
        landscape = next((photo for photo in photos if photo['w'] > photo['h']), None)
        cover = videos[0] if videos else (landscape or photos[0])
        cover = {**cover, 'type': 'video' if videos else 'image'}
        works.append({
            'title': title,
            'slug': slug,
            'photos': photos,
            'videos': videos,
            'cover': cover
        })

    OUTPUT.write_text(
        '/* Generado por tools/generate-works.py. No editar a mano. */\n'
        'window.WORKS = ' + json.dumps({'works': works}, ensure_ascii=False, indent=2) + ';\n',
        encoding='utf-8')
    print(f'{len(works)} trabajos, {sum(len(w["photos"]) for w in works)} fotos, '
          f'{sum(len(w["videos"]) for w in works)} videos -> {rel(OUTPUT)}')


if __name__ == '__main__':
    main()
