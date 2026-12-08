#!/usr/bin/env python3
"""Cut the homepage hero wall's camera clips: public/media/hero/<id>.mp4 and .webm, a <id>.webp
poster of the first frame, and provenance.json.

Each clip is a segment of a recorded episode, cropped to 4:3, sped up by its factor and scaled to
400x300 at 20 FPS. Its last FADE seconds dissolve into the segment's first, and playback starts
after them, so the loop has no cut. Simulator clips are Kinex episodes that succeeded, from the
kinex-traces dataset at REVISION (kinex-sim's own camera recordings); real-robot clips are the
gallery masters' robot footage, from a stacx-lab.github.io checkout with its Git LFS masters.

    python3 scripts/hero-clips.py --lab ../stacx-lab.github.io [--clip ID ...] [--preview]

--preview writes a contact sheet per clip to gallery/.cache/hero/preview instead of publishing.
Requires ffmpeg with libx264, libvpx-vp9 and libwebp.
"""
import argparse, hashlib, json, subprocess, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/media/hero'
CACHE = ROOT / 'gallery/.cache/hero'
DATASET = 'stacx-lab/kinex-traces'
REVISION = 'df9e9810e4a4b36ee2fc198998cb9d4d8a9f1e06'
W, H, FPS, FADE = 400, 300, 20, 0.6
ENCODE = {
    'mp4': ['-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an'],
    'webm': ['-c:v', 'libvpx-vp9', '-deadline', 'good', '-cpu-used', '2', '-row-mt', '1', '-crf', '40', '-b:v', '0', '-an'],
}

# id: source, segment start and end in source seconds, speed, crop (x, y, w, h; None: the whole
# frame, already 4:3). Sources: traces:<episode>/<camera> (an episode directory of the dataset),
# lab:<path> (the stacx-lab.github.io checkout) or page:<path> (this repository).
TRACE = {
    'xylo': 'robodojo/v12/gpt-6.2-astra/xhigh/05-play-xylophone/seed0-layout0',
    'bottles': 'robodojo/default/gpt-6.2-astra/high/41-put-bottles-into-dustbin/seed0-layout1',
    'screws': 'robodojo/default/gpt-6.2-astra/medium/09-fasten-screws/seed0-layout0',
    'coin': 'robodojo/v10/gpt-6.2-astra/medium/08-deposit-coin/seed0-layout1',
    'microwave': 'robocasa/v2/gpt-6.2-astra/xhigh/31-steam-in-microwave/seed21',
    'bowls': 'robocasa/v1/gpt-6.2-astra/xhigh/30-stack-bowls-cabinet/seed21',
    'bread': 'robocasa/default/gpt-6.2-astra/xhigh/35-arrange-bread-basket/seed21',
    'glue': 'handson/ho10/claude-opus-5.5/xhigh/63-eval-gen04-pass-glue-stick/seed0',
}
CLIPS = {
    # Simulation
    'dojo-xylo': (f'traces:{TRACE["xylo"]}/third_person', 0.4, 13.0, 2, None),
    'dojo-bottle': (f'traces:{TRACE["bottles"]}/third_person', 0, 11.4, 2, None),
    'dojo-nuts': (f'traces:{TRACE["screws"]}/third_person', 2, 16, 2, None),
    'dojo-nuts-wrist': (f'traces:{TRACE["screws"]}/right_wrist', 8, 22, 2, None),
    'dojo-coin': (f'traces:{TRACE["coin"]}/left_wrist', 1.6, 6.3, 1.2, None),
    'casa-microwave': (f'traces:{TRACE["microwave"]}/third_person', 17, 37, 3, None),
    'casa-bowl': (f'traces:{TRACE["bowls"]}/third_person', 9, 24, 2.5, None),
    'casa-basket': (f'traces:{TRACE["bread"]}/wrist', 26, 48, 3, (88, 0, 784, 588)),
    'handson-glue': (f'traces:{TRACE["glue"]}/third_person', 0, 15.6, 2, None),
    'handson-glue-wrist': (f'traces:{TRACE["glue"]}/right_wrist', 5, 15.6, 1.5, None),
    'abc-top': ('lab:public/kinex/media/gallery/yam-hang-mug/yam-hang-mug.mp4', 8, 20, 1, (40, 124, 1088, 816)),
    'abc-calib': ('page:public/video/calib-dual-arm.mp4', 30, 46, 2, (110, 40, 360, 270)),
    'abb': ('page:gallery/.masters/abb-sorting.mp4', 64, 72, 1, (40, 124, 1048, 786)),
    # Real world
    'yam-cube': ('lab:gallery/.masters/abc-yam-cube.mp4', 37, 45, 1, (176, 226, 816, 612)),
    'yam-cup': ('lab:gallery/.masters/real-hang-mug.mp4', 28, 40, 1, (40, 124, 1088, 816)),
    'xarm': ('lab:gallery/.masters/xarm-sort.mp4', 28, 38, 1, (130, 192, 904, 678)),
    'teleavatar': ('lab:gallery/.masters/teleavatar-tube-transfer.mp4', 27, 37, 1, (312, 226, 816, 612)),
    'teleavatar-arm': ('lab:gallery/.masters/teleavatar-tube-transfer.mp4', 60, 72, 1, (176, 226, 816, 612)),
    'go2': ('lab:gallery/.masters/go2-trash-clean.mp4', 3, 13, 1, (312, 226, 816, 612)),
    'go2-arm': ('lab:gallery/.masters/go2-trash-clean.mp4', 79, 89, 1, (176, 226, 816, 612)),
}


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def fetch(path):
    """A dataset file at REVISION, downloaded once into the cache."""
    local = CACHE / 'traces' / REVISION[:12] / path
    if not local.exists():
        local.parent.mkdir(parents=True, exist_ok=True)
        url = f'https://huggingface.co/datasets/{DATASET}/resolve/{REVISION}/{path}'
        with urllib.request.urlopen(url) as response:
            local.with_suffix('.part').write_bytes(response.read())
        local.with_suffix('.part').rename(local)
    return local


def resolve(source, lab):
    """The local file of a source, its provenance name, and the episode it records (traces only)."""
    kind, path = source.split(':', 1)
    if kind == 'traces':
        episode, camera = path.rsplit('/', 1)
        verdict = json.loads(fetch(f'{episode}/detail/verdict.json').read_text())
        if not verdict['success']:
            raise SystemExit(f'{episode} did not succeed')
        return (fetch(f'{episode}/{camera}.mp4'), f'hf://datasets/{DATASET}@{REVISION}/{episode}/{camera}.mp4',
                {'task': verdict.get('task_id') or verdict['evaluation']['task_id'],
                 **{key: verdict[key] for key in ('success', 'steps', 'simulation_time_s')}})
    base = {'lab': lab, 'page': ROOT}[kind]
    return base / path, f'{"stacx-lab.github.io" if kind == "lab" else "kinex-page"}/{path}', None


def graph(start, end, speed, crop):
    """The clip's filters: segment, crop, speed, scale, then the end dissolving into the start."""
    length = (end - start) / speed
    crop = f'crop={crop[2]}:{crop[3]}:{crop[0]}:{crop[1]},' if crop else ''
    return (f'[0:v]trim={start}:{end},setpts=(PTS-STARTPTS)/{speed},{crop}scale={W}:{H}:flags=lanczos,'
            f'fps={FPS},format=yuv420p,split[a][b];'
            f'[a]trim=start={FADE},setpts=PTS-STARTPTS[body];[b]trim=end={FADE},setpts=PTS-STARTPTS[head];'
            f'[body][head]xfade=transition=fade:duration={FADE}:offset={length - 2 * FADE:.3f},format=yuv420p[v]'), length - FADE


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, args)], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--lab', type=Path, required=True, help='stacx-lab.github.io checkout with its LFS masters')
    parser.add_argument('--clip', action='append', choices=CLIPS, help='only these clips')
    parser.add_argument('--preview', action='store_true', help='contact sheets instead of publishing')
    args = parser.parse_args()
    manifest = OUT / 'provenance.json'
    records = {c['id']: c for c in json.loads(manifest.read_text()).get('clips', [])} if manifest.exists() else {}
    for name in args.clip or CLIPS:
        source, start, end, speed, crop = CLIPS[name]
        path, origin, episode = resolve(source, args.lab.resolve())
        filters, duration = graph(start, end, speed, crop)
        if args.preview:
            sheet = CACHE / 'preview' / f'{name}.png'
            sheet.parent.mkdir(parents=True, exist_ok=True)
            ffmpeg('-i', path, '-filter_complex', f'{filters};[v]fps={8 / duration},tile=4x2', '-frames:v', 1, sheet)
            print(sheet)
            continue
        for kind, settings in ENCODE.items():
            ffmpeg('-i', path, '-filter_complex', filters, '-map', '[v]', *settings, OUT / f'{name}.{kind}')
        ffmpeg('-i', OUT / f'{name}.mp4', '-frames:v', 1, '-c:v', 'libwebp', '-quality', 62, OUT / f'{name}.webp')
        files = {kind: OUT / f'{name}.{kind}' for kind in (*ENCODE, 'webp')}
        records[name] = {
            'id': name, 'source': origin, 'source_sha256': sha256(path), **({'episode': episode} if episode else {}),
            'segment_s': [start, end], 'speed': speed, 'crop': list(crop) if crop else None,
            'duration_s': round(duration, 2),
            'files': {kind: {'bytes': f.stat().st_size, 'sha256': sha256(f)} for kind, f in files.items()}}
        print(f'{name}: {duration:.1f} s, ' + ', '.join(f'{k} {f.stat().st_size // 1024} KiB' for k, f in files.items()))
    if args.preview:
        return
    manifest.write_text(json.dumps({
        'schema': 'kinex/hero-wall/2',
        'notes': [
            f'Camera clips on the homepage hero wall: <id>.mp4 (H.264, CRF 30, faststart) and <id>.webm (VP9, '
            f'CRF 40), {W}x{H} at {FPS} FPS, and a WebP poster of the first frame. Cut by scripts/hero-clips.py.',
            'Each is a source segment, cropped to 4:3 and sped up by its factor; its last '
            f'{FADE} s dissolve into the segment\'s start so that the loop is seamless.',
            'Simulator clips are kinex-sim camera recordings of Kinex episodes that succeeded (episode: from the '
            "episode's detail/verdict.json); real-robot clips are the robot footage of the gallery masters.",
        ],
        'clips': [records[name] for name in CLIPS if name in records],
    }, indent=2, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    main()
