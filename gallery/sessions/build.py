#!/usr/bin/env python3
"""Redraw the Kinex session in the real-world gallery videos with the Kinex 1.1.4 tools.

The recording, its retiming, the title and the status line are cut unchanged from the archival
master and set on the grid of the lab's kinex-session-video skill (scripts/session_layout.py):
a 1920×808 frame without the master's Kinex heading, session prompt line and rules. The
right-hand column is drawn again with the skill's code: a compact device map, and the session,
whose cards come from gallery/sessions/<id>.yaml. Each card shows the exec program (or other
current tool call) that does what one or more recorded calls did, at the times those calls ran
and returned, with the camera observation the recorded call returned. Programs use only
devices, world time and the builtin kinex.lib; the device profiles they assume and the saved
programs they run are in gallery/sessions/workspaces/<robot>. See README.md.

The camera observations are cut from the master. The original panel is rebuilt from the
recorded provenance with the original card code (OriginalPanel) and compared with the master,
which locates each observation to the pixel; see `observations`.

Inputs come from a checkout of stacx-lab.github.io, given as --lab:
  gallery/.masters/<id>.mp4                   archival master (Git LFS)
  gallery/<id>/<id>.provenance.json           every displayed event, with its timing
  gallery/<id>/edit.json                      device-map geometry of the YAM and xArm setups
  .agents/skills/kinex-session-video          frame layout, cards, device map and fonts
  gallery/go2-trash-clean/go2_d1.py           the Go2 + D1 map
  gallery/teleavatar-tube-transfer/device_map.py   the TeleAvatar map

  python3 gallery/sessions/build.py --lab ../stacx-lab.github.io --check     # specs only
  python3 gallery/sessions/build.py --lab ../stacx-lab.github.io --preview   # contact sheets
  python3 gallery/sessions/build.py --lab ../stacx-lab.github.io             # render and deliver

Python 3.10+ with Pillow, NumPy and PyYAML; ffmpeg with libx264 and libvpx-vp9.
"""
import argparse
import ast
import concurrent.futures
import hashlib
import importlib.util
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import yaml
from PIL import Image, ImageColor, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
CACHE = HERE / '.cache'
W, H, FPS = 1920, 1080, 30          # the recorded master
RIGHT_X, RIGHT_W = 1170, 710
PANEL_Y, PANEL_H = 350, 606         # the master's session panel, rebuilt to find the observations
# Master rows copied into the new frame, and where the master drew them: the title and subtitle
# (title drawn at y 28) and the status line (baseline 1005). They move to the layout's
# TITLE_XY and STATUS_BASELINE.
MASTER_TITLE = ((0, 30, 1140, 118), 28)
MASTER_STATUS = ((0, 980, 1140, 1016), 1005)
# The background as every master decodes it; the copied rows are shifted to BG by the difference
# so that no seam shows around them.
MASTER_BG = (242, 238, 230)
layout = None   # the skill's session_layout module, imported by Lab

# How each master was drawn: the text layout engine of the Pillow build that rendered it,
# the observation thumbnail size, whether user cards appeared without typing, and where the
# recording sits in it. Then the device map: 'edit' draws edit.json's shapes, with the names in
# these rails, top to bottom (None leaves a row empty); the Go2 and TeleAvatar maps and their
# rails come from their lab modules.
YAM_RAILS = dict(left=['camera_261122276272', 'camera_261122276271', 'arm_1', 'gripper_1', 'world'],
                 right=[None, 'camera_261922276652', 'arm_2', 'gripper_2'])
VIDEOS = {
    'abc-yam-cube': dict(engine='basic', image=(464, 348), user_done=False, footage=(40, 226, 1128, 838),
                         map='edit', rails=YAM_RAILS, workspace='yam'),
    'teleavatar-tube-transfer': dict(engine='raqm', image=(557, 348), user_done=True, footage=(40, 226, 1128, 838),
                                     map='teleavatar', workspace='teleavatar'),
    'go2-trash-clean': dict(engine='basic', image=(464, 348), user_done=False, footage=(40, 226, 1128, 838),
                            map='go2', workspace='go2'),
    'real-hang-mug': dict(engine='basic', image=(464, 348), user_done=False, footage=(40, 124, 1128, 940),
                          map='edit', rails=YAM_RAILS, workspace='yam'),
    'xarm-sort': dict(engine='basic', image=(464, 348), user_done=True, footage=(40, 192, 1128, 872),
                      map='edit', workspace='xarm', rails=dict(
                          left=[None, 'xarm'], right=['host', 'third_person_camera', 'wrist_camera', 'gripper'])),
}
ENCODERS = {
    'mp4': ['-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'],
    'webm': ['-c:v', 'libvpx-vp9', '-deadline', 'good', '-cpu-used', '3', '-b:v', '0', '-crf', '38', '-row-mt', '1',
             '-pix_fmt', 'yuv420p'],
}
# Frames reach the encoders as RGB: without -pix_fmt, libvpx-vp9 would keep RGB (VP9 profile 1),
# which many browsers and hardware decoders cannot play. Every delivery file is 4:2:0.
MASTER_ENCODER = ['-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']


def sha256(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as stream:
        for chunk in iter(lambda: stream.read(1 << 20), b''):
            digest.update(chunk)
    return digest.hexdigest()


class Lab:
    """The lab checkout: fonts, the original renderer and per-video inputs."""

    def __init__(self, root):
        self.root = Path(root).resolve()
        self.skill = self.root / '.agents/skills/kinex-session-video'
        fonts = self.skill / 'assets/fonts'
        self.fonts = {name: fonts / f'{name}.ttf' for name in
                      ('Lato-Regular', 'Lato-Bold', 'CommitMono-Regular', 'CommitMono-Bold')}
        for path in [*self.fonts.values(), self.skill / 'scripts/session_layout.py']:
            if not path.exists():
                raise SystemExit(f'--lab {root}: missing {path}')
        sys.path.insert(0, str(self.skill / 'scripts'))
        global layout
        import session_layout as layout

    def font(self, name, size, engine='basic'):
        layout = ImageFont.Layout.BASIC if engine == 'basic' else ImageFont.Layout.RAQM
        return ImageFont.truetype(str(self.fonts[name]), size, layout_engine=layout)

    def provenance(self, video):
        return json.loads((self.root / f'gallery/{video}/{video}.provenance.json').read_text())

    def edit(self, video):
        return json.loads((self.root / f'gallery/{video}/edit.json').read_text())

    def master(self, video):
        path = self.root / f'gallery/.masters/{video}.mp4'
        if path.stat().st_size < 1000:
            raise SystemExit(f'{path} is an LFS pointer; run git lfs pull in {self.root}')
        return path

    def module(self, video, name):
        spec = importlib.util.spec_from_file_location(f'{video}_{name}', self.root / f'gallery/{video}/{name}.py')
        module = importlib.util.module_from_spec(spec)
        sys.path.insert(0, str(self.root / f'gallery/{video}'))
        spec.loader.exec_module(module)
        return module


# ---------------------------------------------------------------------------------------------
# Master frames


def read_frames(video, indices):
    """The master's frames at the given indices, as RGB arrays, in one decoding pass."""
    indices = sorted(set(indices))
    if not indices:
        return {}
    def balanced(parts):
        return parts[0] if len(parts) == 1 else '(' + balanced(parts[:len(parts)//2]) + '+' + balanced(parts[len(parts)//2:]) + ')'
    CACHE.mkdir(parents=True, exist_ok=True)
    script = CACHE / f'{video.stem}.select.txt'
    script.write_text('select=' + balanced([f'eq(n\\,{i})' for i in indices]))
    proc = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(video), '-filter_script:v', str(script),
                             '-fps_mode', 'vfr', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    frames, size = {}, W * H * 3
    for index in indices:
        data = proc.stdout.read(size)
        if len(data) != size:
            raise RuntimeError(f'{video} ended before frame {index}')
        frames[index] = np.frombuffer(data, np.uint8).reshape(H, W, 3)
    proc.stdout.close()
    if proc.wait() != 0:
        raise RuntimeError(f'decoding {video} failed')
    return frames


class FrameStream:
    """Every frame of the master, in order."""

    def __init__(self, video):
        self.proc = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(video), '-f', 'rawvideo',
                                      '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)

    def __iter__(self):
        size = W * H * 3
        while True:
            data = self.proc.stdout.read(size)
            if len(data) < size:
                break
            yield Image.frombytes('RGB', (W, H), data)
        self.proc.stdout.close()
        if self.proc.wait() != 0:
            raise RuntimeError('decoding the master failed')


# ---------------------------------------------------------------------------------------------
# The original panel, rebuilt to locate the camera observations in the master


def scroll(cards, panel_h=PANEL_H):
    """Stack cards from the top and keep the newest in view, as the original renderer did:
    the y offset in the panel of each card."""
    total = sum(card.height for card in cards)
    offset = max(0, total - panel_h)
    ys, y = [], -offset
    for card in cards:
        ys.append(y)
        y += card.height
    return ys


class OriginalPanel:
    """The recorded session panel with placeholder images, drawn by the card code that drew the
    masters (the skill's render_video.Renderer.card before it adopted session_layout), kept
    here unchanged so that the rebuilt panel matches the master."""

    def __init__(self, lab, video, events):
        config = VIDEOS[video]
        engine = config['engine']
        self.font = lab.font('CommitMono-Regular', 17, engine)
        self.tool_font = lab.font('CommitMono-Bold', 17, engine)
        self.small = lab.font('Lato-Regular', 17, engine)
        self.images, self.colors, self.complete = {}, {}, {}
        for event in events:
            for record in event['images']:
                index = len(self.colors) + 1
                self.colors[record['filename']] = (251, index, 249)
                self.images[record['filename']] = Image.new('RGB', config['image'], self.colors[record['filename']])
        self.events, self.user_done = events, config['user_done']

    def card(self, event, progress=1.0, t=0.0):
        if self.user_done and event['kind'] == 'user':
            progress = 1.0
        finished = progress >= 1
        if finished and event['start'] in self.complete:
            return self.complete[event['start']]
        is_tool = event['kind'] == 'tool'
        typed_at = event.get('typing_fraction', .25)
        result_at = event.get('result_fraction', .76)
        done = finished or progress >= result_at
        text = layout.wrap(event['body'])
        if not finished:
            text = text[:min(len(text), int(len(text) * progress / typed_at))]
        lines = text.split('\n')
        result = layout.wrap(event['result']) if done else ''
        if result and not finished:
            result = result[:int(len(result) * min(1, (progress - result_at) / max(.01, 1 - result_at)))]
        result_lines = result.split('\n') if result else []
        pics = event['images'] if done else []
        h = 50 + len(lines) * 24 + (len(result_lines) * 24 + 14 if result else 0)
        h += sum(self.images[r['filename']].height + 29 for r in pics)
        bg = ('#f3ded8' if event['error'] else '#deebe1') if done else '#e1e6eb'
        if not is_tool:
            bg = '#eae7df' if event['kind'] == 'user' else '#faf8f3'
        im = Image.new('RGB', (RIGHT_W, h + 12), '#faf8f3')
        d = ImageDraw.Draw(im)
        d.rectangle((0, 0, RIGHT_W, h), fill=bg)
        d.text((17, 12), event['title'], font=self.tool_font, fill='#30362e')
        if 'code_field' in event:
            d.text((32 + d.textlength(event['title'], font=self.tool_font), 14), 'code excerpt', font=self.small, fill='#7a7e76')
        if is_tool:
            status = 'error' if event['error'] and done else ('done' if done else 'running')
            d.text((RIGHT_W - 108, 14), status, font=self.small, fill='#7a7e76')
            if not done:
                angle = int(t * 360) % 360
                d.arc((RIGHT_W - 31, 17, RIGHT_W - 17, 31), angle, angle + 270, fill='#6b7f94', width=2)
            else:
                d.ellipse((RIGHT_W - 27, 20, RIGHT_W - 19, 28), fill='#a45d51' if event['error'] else '#5e8262')
        y = 42
        for line in lines:
            color = '#675797' if line.lstrip().startswith(('from ', 'import ', 'return ', 'def ')) else '#30362e'
            d.text((17, y), line, font=self.font, fill=color)
            y += 24
        if result:
            y += 10
            for line in result_lines:
                d.text((17, y), line, font=self.font, fill='#53664f' if not event['error'] else '#984c42')
                y += 24
        for record in pics:
            pic = self.images[record['filename']]
            label = record.get('device_id') or 'image'
            if record.get('capture_timestamp_s') is not None:
                label += f" · {record['capture_timestamp_s']:.2f} s"
            d.text((17, y + 2), label, font=self.small, fill='#7a7e76')
            y += 27
            im.paste(pic, (17, y))
            y += pic.height + 2
        if finished:
            self.complete[event['start']] = im
        return im

    def panel(self, t):
        i = layout.active_index(self.events, t)
        e = self.events[i]
        progress = min(1, max(0, (t - e['start']) / e['duration']))
        cards = [self.card(x) for x in self.events[max(0, i - 5):i]] + [self.card(e, progress, t)]
        out = Image.new('RGB', (RIGHT_W, PANEL_H), '#faf8f3')
        for card, y in zip(cards, scroll(cards)):
            out.paste(card, (0, y))
        return np.asarray(out)

    def rect(self, panel, filename):
        """The placeholder's bounding box in a panel, and whether all of it is in view."""
        color = self.colors[filename]
        mask = np.all(panel == color, axis=-1)
        if not mask.any():
            return None, False
        ys, xs = np.nonzero(mask)
        box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
        whole = (box[2] - box[0], box[3] - box[1]) == self.images[filename].size and mask.sum() == (box[2] - box[0]) * (box[3] - box[1])
        return box, whole


def observations(lab, video, events, out_dir):
    """Cut every camera observation from the master where the rebuilt panel shows it whole.

    Up to five frames that show it at one position are combined by their median, which
    removes most of the compression noise. The rebuilt panel must agree with the master
    outside the images in every frame used, which checks the layout as well."""
    out_dir.mkdir(parents=True, exist_ok=True)
    original = OriginalPanel(lab, video, events)
    plans = {}
    for i, event in enumerate(events):
        for record in event['images']:
            name = record['filename']
            result_at = event['start'] + event['result_fraction'] * event['duration']
            first = math.ceil(result_at * FPS)
            last = min(round(lab_duration(events) * FPS) - 1, math.ceil((event['end'] + 3) * FPS))
            chosen, where = [], None
            for frame in range(first, last + 1):
                box, whole = original.rect(original.panel(frame / FPS), name)
                if whole and (where is None or box == where):
                    where = box
                    chosen.append(frame)
                    if len(chosen) == 5:
                        break
                elif chosen:
                    break
            if not chosen:
                raise RuntimeError(f'{video}: {name} is never wholly in view')
            plans[name] = dict(frames=chosen, box=where, event=i)
    needed = sorted({f for plan in plans.values() for f in plan['frames']})
    frames = read_frames(lab.master(video), needed)
    checks = []
    for frame in needed:
        mine = original.panel(frame / FPS).astype(int)
        ref = frames[frame][PANEL_Y:PANEL_Y + PANEL_H, RIGHT_X:RIGHT_X + RIGHT_W].astype(int)
        placeholder = np.zeros(mine.shape[:2], bool)
        for color in original.colors.values():
            placeholder |= np.all(mine == color, axis=-1)
        error = float(np.abs(mine - ref).max(-1)[~placeholder].mean())
        checks.append(error)
        if error > 4:
            raise RuntimeError(f'{video}: rebuilt panel differs from the master at frame {frame} (mean {error:.2f})')
    records = {}
    for name, plan in plans.items():
        x0, y0, x1, y1 = plan['box']
        stack = np.stack([frames[f][PANEL_Y + y0:PANEL_Y + y1, RIGHT_X + x0:RIGHT_X + x1] for f in plan['frames']])
        image = Image.fromarray(np.median(stack, axis=0).round().astype(np.uint8))
        path = out_dir / name
        image.save(path)
        records[name] = dict(file=str(path.relative_to(REPO)), sha256=sha256(path), master_frames=plan['frames'],
                             panel_box=list(plan['box']), size=list(image.size))
    return records, dict(frames_checked=len(needed), max_mean_abs_difference=round(max(checks), 3))


def lab_duration(events):
    return events[-1]['end']


# ---------------------------------------------------------------------------------------------
# The new session: session_layout cards


def load_session(video, events):
    """Compile gallery/sessions/<video>.yaml against the recorded events."""
    spec = yaml.safe_load((HERE / f'{video}.yaml').read_text())
    if spec['id'] != video:
        raise ValueError(f'{video}.yaml names {spec["id"]}')
    cards, covered = [], []
    for n, item in enumerate(spec['cards']):
        span = item['old'] if isinstance(item['old'], list) else [item['old']]
        span = list(range(span[0], span[-1] + 1))
        covered.extend(span)
        olds = [events[i] for i in span]
        first, last = olds[0], olds[-1]
        card = dict(ref=f'{video}#{n} (old {span[0]}{"–" + str(span[-1]) if len(span) > 1 else ""})',
                    old=span, start=first['start'], end=last['end'], user_done=VIDEOS[video]['user_done'])
        card['duration'] = card['end'] - card['start']
        if first['kind'] in ('user', 'assistant'):
            if len(span) != 1 or set(item) - {'old', 'text'}:
                raise ValueError(f"{card['ref']}: a message stays as recorded")
            card.update(kind=first['kind'], title=first['title'], body=item.get('text', first['body']), error=False,
                        typing_fraction=first['typing_fraction'], result_fraction=first['result_fraction'],
                        devices=[])
            if item.get('text') and item['text'] not in first['body']:
                raise ValueError(f"{card['ref']}: message text must be an excerpt of the recorded one")
        else:
            if any(e['kind'] != 'tool' for e in olds):
                raise ValueError(f"{card['ref']}: a tool card spans only tool calls")
            if any(e['error'] for e in olds[:-1]):
                raise ValueError(f"{card['ref']}: only the last call of a span may fail")
            tool = item['tool']
            card.update(kind='tool', title=tool, error=bool(item.get('error', last['error'])))
            if card['error'] != bool(last['error']):
                raise ValueError(f"{card['ref']}: the card must fail exactly when the recorded call did")
            if tool == 'exec':
                if bool(item.get('code')) == bool(item.get('file')):
                    raise ValueError(f"{card['ref']}: exec shows either a program or a saved file")
                card['subject'] = item['description']
                for key in ('code', 'file', 'args', 'files'):
                    if key in item:
                        card[key] = item[key]
                if item.get('code'):
                    try:
                        ast.parse(item['code'])
                    except SyntaxError as error:
                        raise ValueError(f"{card['ref']}: program does not parse: {error}") from None
            else:
                card['subject'] = item.get('subject', '')
                if 'args' in item:
                    card['json'] = item['args']
                for key in ('file', 'code'):
                    if key in item:
                        card[key] = item[key]
            card['result'] = item.get('result', '')
            result_at = last['start'] + last['result_fraction'] * last['duration']
            card['result_fraction'] = min(.99, max(.001, (result_at - card['start']) / card['duration']))
            card['typing_fraction'] = min(card['result_fraction'] * .8, .24 / card['duration'])
            images = [(i, r) for i, e in zip(span, olds) for r in e['images']]
            wanted = item.get('image', 'last')
            if wanted == 'none' or not images:
                card['image'] = None
            else:
                old_index, record = images[-1] if wanted == 'last' else next((i, r) for i, r in images if i == wanted)
                card['image'] = dict(filename=record['filename'], label=item.get('image_label', record['device_id']),
                                     from_old=old_index)
                if images[-1][0] != span[-1] and wanted == 'last':
                    raise ValueError(f"{card['ref']}: the observation must come from the span's last call")
            card['images'] = [card['image']] if card['image'] else []
            recorded = sorted({d for e in olds for d in (e.get('active_devices') or e.get('devices') or [])})
            card['devices'] = item.get('devices', recorded)
        card['recorded'] = [dict(index=i, entry=events[i]['entry'], title=events[i]['title'],
                                 tool_call_id=events[i].get('tool_call_id')) for i in span]
        cards.append(card)
    if covered != list(range(len(events))):
        raise ValueError(f'{video}: cards must cover recorded events 0–{len(events) - 1} once, in order')
    return spec, cards


# ---------------------------------------------------------------------------------------------
# Device maps


def device_map(lab, video, edit):
    """The header's device map, with session_layout.DeviceMap: the YAM and xArm setups drawn
    from edit.json, the Go2 and TeleAvatar from their lab modules."""
    kind = VIDEOS[video]['map']
    if kind == 'edit':
        config = edit['device_map']
        return layout.DeviceMap(lambda active, height: layout.edit_drawing(config, active, height),
                                VIDEOS[video]['rails'], layout.TEAL, devices=[d['id'] for d in config['devices']],
                                name=video)
    if kind == 'teleavatar':
        module = lab.module(video, 'device_map')
        return layout.DeviceMap(module.drawing, module.RAILS, layout.VIOLET, name=video)
    module = lab.module(video, 'go2_d1')
    return layout.DeviceMap(module.drawing, module.RAILS, layout.device_colors(module.COLORS, module.IDLE),
                            devices=module.COLORS, name=video)


# ---------------------------------------------------------------------------------------------
# Rendering


class Video:
    def __init__(self, lab, video):
        self.lab, self.video = lab, video
        self.prov = lab.provenance(video)
        self.edit = lab.edit(video)
        self.events = self.prov['events']
        self.duration = self.prov['duration_s']
        self.frames = round(self.duration * FPS)
        self.spec, self.cards = load_session(video, self.events)
        self.images = None
        self.map = device_map(lab, video, self.edit)
        self.bg_offset = np.array(ImageColor.getrgb(layout.BG), np.int16) - MASTER_BG
        # The part of the master's recording that fills the footage box, centred; never enlarged.
        box = layout.FOOTAGE_BOX
        self.footage_size, self.footage_at = (box[2] - box[0], box[3] - box[1]), box[:2]
        self.footage = layout.cover(VIDEOS[video]['footage'], self.footage_size)
        self.rows = [(MASTER_TITLE[0], layout.TITLE_XY[1] - MASTER_TITLE[1]),
                     (MASTER_STATUS[0], layout.STATUS_BASELINE - MASTER_STATUS[1])]

    def prepare(self):
        out = CACHE / self.video / 'observations'
        self.extraction, self.layout_check = observations(self.lab, self.video, self.events, out)
        images = {name: Image.open(REPO / record['file']).convert('RGB') for name, record in self.extraction.items()}
        self.session = layout.SessionPanel(self.cards, images)

    def compose(self, master, t):
        """The delivered frame from a master frame: the title, the recording and the status line
        set closer together, the device map and the session beside them."""
        panel, card = self.session.panel(t)
        out = Image.new('RGB', (layout.W, layout.H), layout.BG)
        for box, shift in self.rows:
            band = np.asarray(master.crop(box), np.int16) + self.bg_offset
            out.paste(Image.fromarray(band.clip(0, 255).astype(np.uint8)), (box[0], box[1] + shift))
        footage = master.crop(self.footage)
        if footage.size != self.footage_size:
            footage = footage.resize(self.footage_size, Image.Resampling.LANCZOS)
        out.paste(footage, self.footage_at)
        ImageDraw.Draw(out).line(layout.DIVIDER, fill=layout.RULE, width=1)
        self.map.draw(out, card['devices'])
        out.paste(panel, (layout.RIGHT_X, layout.SESSION_Y))
        return out

    def preview(self, times):
        indices = [min(self.frames - 1, round(t * FPS)) for t in times]
        frames = read_frames(self.lab.master(self.video), indices)
        tile = (layout.W // 2, layout.H // 2)
        sheet = Image.new('RGB', (layout.W, (tile[1] + 25) * math.ceil(len(indices) / 2)), layout.BG)
        out = CACHE / self.video / 'preview'
        out.mkdir(parents=True, exist_ok=True)
        small = self.lab.font('Lato-Regular', 17)
        for n, index in enumerate(sorted(set(indices))):
            frame = self.compose(Image.fromarray(frames[index]), index / FPS)
            frame.save(out / f'{index:05}.jpg', quality=92)
            x, y = n % 2 * tile[0], n // 2 * (tile[1] + 25)
            sheet.paste(frame.resize(tile, Image.Resampling.LANCZOS), (x, y))
            ImageDraw.Draw(sheet).text((x + 12, y + tile[1] + 3), f'{index / FPS:.2f}s', font=small, fill=layout.INK)
        sheet.save(out / 'contact.jpg', quality=90)
        return out

    def render(self, stage):
        """Compose every frame once and encode the master and both delivery files from them."""
        stage.mkdir(parents=True, exist_ok=True)
        targets = {'master': (stage / f'{self.video}.master.mp4', MASTER_ENCODER),
                   'mp4': (stage / f'{self.video}.mp4', ENCODERS['mp4']),
                   'webm': (stage / f'{self.video}.webm', ENCODERS['webm'])}
        procs = {key: subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                                        '-s', f'{layout.W}x{layout.H}', '-r', str(FPS), '-i', '-', '-an', *settings,
                                        '-threads', '8', str(path)], stdin=subprocess.PIPE)
                 for key, (path, settings) in targets.items()}
        poster_index = round(self.edit['poster_time'] * FPS)
        count = 0
        try:
            for index, frame in enumerate(FrameStream(self.lab.master(self.video))):
                if index >= self.frames:
                    break
                frame = self.compose(frame, index / FPS)
                data = frame.tobytes()
                for proc in procs.values():
                    proc.stdin.write(data)
                if index == poster_index:
                    frame.save(stage / f'{self.video}.poster.jpg', quality=95)
                count += 1
                if index % 300 == 0:
                    print(f'{self.video}: {index / FPS:.0f}/{self.duration:.0f}s', flush=True)
        finally:
            for proc in procs.values():
                proc.stdin.close()
            failed = [key for key, proc in procs.items() if proc.wait() != 0]
        if failed or count != self.frames:
            raise RuntimeError(f'{self.video}: encoding failed ({failed}) or {count} of {self.frames} frames')
        for key in ('master', 'mp4', 'webm'):
            verify(targets[key][0], self.frames, self.duration)
        return {key: path for key, (path, _) in targets.items()}


def verify(path, frames, duration):
    probe = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames',
                                                '-show_entries', 'stream=nb_read_frames,width,height,pix_fmt:format=duration,start_time',
                                                '-of', 'json', str(path)]))
    stream = probe['streams'][0]
    if int(stream['nb_read_frames']) != frames or (stream['width'], stream['height']) != (layout.W, layout.H) \
            or stream['pix_fmt'] != 'yuv420p':
        raise RuntimeError(f'{path}: {stream}')
    if abs(float(probe['format']['duration']) - duration) > .0011 or abs(float(probe['format'].get('start_time', 0))) > .0011:
        raise RuntimeError(f'{path}: duration {probe["format"]}')
    subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-i', str(path), '-f', 'null', '-'], check=True)


def publish(video, outputs, session):
    """Replace the delivery files and their manifest entry, and write the session provenance."""
    target = REPO / f'public/media/gallery/{video.video}'
    for ext in ('mp4', 'webm'):
        shutil.copy2(outputs[ext], target / f'{video.video}.{ext}')
    shutil.copy2(outputs['master'].with_name(f'{video.video}.poster.jpg'), target / f'{video.video}.poster.jpg')
    files = {ext: dict(bytes=(target / f'{video.video}.{ext}').stat().st_size, sha256=sha256(target / f'{video.video}.{ext}'))
             for ext in ('mp4', 'webm', 'poster.jpg')}
    manifest_path = REPO / 'public/media/gallery/manifest.json'
    manifest = json.loads(manifest_path.read_text())
    clip = next(c for c in manifest['clips'] if c['id'] == video.video)
    clip.update(files=files, mp4_sha256=files['mp4']['sha256'], width=layout.W, height=layout.H,
                source=f'gallery/.masters/{video.video}.mp4 (redrawn session; master in gallery/sessions/.cache)',
                source_sha256=sha256(outputs['master']), source_bytes=outputs['master'].stat().st_size,
                session=f'gallery/sessions/{video.video}.yaml', session_sha256=sha256(HERE / f'{video.video}.yaml'),
                session_provenance=f'gallery/sessions/provenance/{video.video}.json',
                recorded_master=dict(path=f'stacx-lab.github.io: gallery/.masters/{video.video}.mp4',
                                     sha256=sha256(video.lab.master(video.video))),
                encoder_settings=ENCODERS)
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
    session['delivery'] = dict(files=files, master=dict(file=str(outputs['master'].relative_to(REPO)),
                                                         sha256=sha256(outputs['master'])))
    write_provenance(video, session)


def session_record(video):
    workspace = HERE / 'workspaces' / VIDEOS[video.video]['workspace']
    keep = ('title', 'subject', 'file', 'args', 'code', 'files', 'json', 'result', 'error', 'devices', 'start', 'end',
            'typing_fraction', 'result_fraction', 'recorded')
    cards = []
    for card in video.cards:
        record = {k: card[k] for k in keep if k in card}
        record['kind'] = card['kind']
        if card['kind'] != 'tool':
            record['body'] = card['body']
        if card.get('image'):
            record['image'] = dict(card['image'], **video.extraction[card['image']['filename']],
                                   displayed_size=list(card['_images'][0].size))
        cards.append(record)
    return dict(
        schema='kinex/gallery-session-redraw/1', video=video.video, kinex=video.spec['kinex'],
        duration_s=video.duration, fps=FPS, frames=video.frames,
        recorded_provenance=f'stacx-lab.github.io: gallery/{video.video}/{video.video}.provenance.json',
        recorded_provenance_sha256=sha256(video.lab.root / f'gallery/{video.video}/{video.video}.provenance.json'),
        recorded_master_sha256=sha256(video.lab.master(video.video)),
        session=f'gallery/sessions/{video.video}.yaml', session_sha256=sha256(HERE / f'{video.video}.yaml'),
        renderer_sha256=sha256(Path(__file__)), layout_check=video.layout_check,
        layout_sha256=sha256(video.lab.skill / 'scripts/session_layout.py'),
        frame=dict(width=layout.W, height=layout.H, footage=dict(master_crop=list(video.footage), box=list(layout.FOOTAGE_BOX))),
        workspace={str(path.relative_to(REPO)): sha256(path) for path in sorted(workspace.rglob('*'))
                   if path.is_file() and '__pycache__' not in path.parts},
        fonts={p.name: sha256(p) for p in video.lab.fonts.values()},
        notes=[
            'The recording, its retiming, the title and the status line are cut unchanged from the recorded master '
            'and set on one grid in a 1920×808 frame: title, subtitle and status line beside the device map; the '
            'recording beside the session panel, with the same top and bottom. A recording taller than 16:9 loses '
            'the excess equally at top and bottom. The master\'s Kinex heading, session prompt line and rules are '
            'left out.',
            'The device map is a compact drawing of the setup the master showed: the same devices, names and '
            'highlighting, with the names in rails at the session panel\'s edges.',
            'The session column is redrawn: each card re-expresses the recorded call(s) it spans in the Kinex '
            f"{video.spec['kinex']} tools, at the times those calls ran and returned. Programs are written to do what "
            'the recorded calls did, with devices, world time and the builtin kinex.lib only, against the device '
            'profiles in the workspace listed here; they are not the recorded source.',
            'Messages from the user and the agent are recorded text. Errors occur where the recorded calls failed; an '
            'error card shows the last line of the failure. Results are shown where the recording kept them.',
            'Camera observations are the recorded ones, cut from the master where the rebuilt original panel shows '
            'them whole, as the median of up to five frames, and scaled down where a program needs the room.',
        ],
        cards=cards)


def write_provenance(video, session):
    out = HERE / 'provenance'
    out.mkdir(exist_ok=True)
    (out / f'{video.video}.json').write_text(json.dumps(session, indent=2, ensure_ascii=False) + '\n')


def run(name, lab_root, mode, times):
    lab = Lab(lab_root)
    video = Video(lab, name)
    if mode == 'check':
        images = {r['filename']: Image.new('RGB', VIDEOS[name]['image']) for e in video.events for r in e['images']}
        layout.SessionPanel(video.cards, images)
        return f'{name}: {len(video.cards)} cards cover {len(video.events)} recorded events'
    video.prepare()
    if mode == 'preview':
        times = times or [c['start'] + c['duration'] * .97 for c in video.cards]
        return f'{name}: preview in {video.preview(times)}'
    outputs = video.render(CACHE / name / 'stage')
    session = session_record(video)
    publish(video, outputs, session)
    return f'{name}: published (layout {video.layout_check})'


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--lab', type=Path, required=True, help='checkout of stacx-lab.github.io with LFS masters')
    parser.add_argument('--video', action='append', choices=sorted(VIDEOS), help='limit to these videos')
    parser.add_argument('--check', action='store_true', help='compile the session specs only')
    parser.add_argument('--preview', action='store_true', help='contact sheets instead of a full render')
    parser.add_argument('--times', type=str, help='preview times in seconds, comma-separated')
    args = parser.parse_args()
    Lab(args.lab)  # fail early on a bad checkout
    names = args.video or list(VIDEOS)
    mode = 'check' if args.check else 'preview' if args.preview else 'render'
    times = [float(t) for t in args.times.split(',')] if args.times else None
    with concurrent.futures.ProcessPoolExecutor(max_workers=len(names)) as pool:
        futures = [pool.submit(run, name, args.lab, mode, times) for name in names]
        failed = False
        for future in futures:
            try:
                print(future.result(), flush=True)
            except Exception as error:  # report every video before failing
                failed = True
                print(f'error: {error}', file=sys.stderr, flush=True)
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
