"""
The music: which part of which recording plays where. Every piece is published by its own artist under CC BY.

  media/_tools/venv/bin/python -I tools/audio/music.py          cuts and levels the pieces into public/audio/music

Sources go to media/_downloads/music2/<file> (gitignored); `src` is where the artist offers it. Times are seconds of the source.
`loop`: from..to sound alike and lie on the same beat of the bar, so the player (src/audio/stream.ts) can go round without a
seam. `bar`: a bar line and the length of a bar, for changes on the beat. The files are plain MP3 frames of constant bit rate
without a bit reservoir: any stretch of frames can be decoded on its own.
"""
import hashlib, json, os, re, subprocess
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
RAW = os.path.join(ROOT, 'media', '_downloads', 'music2')
OUT = os.path.join(ROOT, 'public', 'audio', 'music')
SEEN = '2027-01-01'
SB = ('Scott Buckley', 'CC BY 4.0', 'https://www.scottbuckley.com.au/library/')
KM = ('Kevin MacLeod', 'CC BY 4.0', 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/')
AC = ('Abhishek Chaudhary', 'CC BY 4.0', 'https://abhishekchaudhary.com/music/')

def P(by, file, page, title, a, b, use, liked, why, **o):
    return dict(by=by[0], lic=by[1], page=by[2] + page, file=file, title=title, a=a, b=b, use=use, liked=liked, why=why, **o)

LOUD, SOFT, AIR = 96, 64, 40  # kbit/s: full mixes, dark ambient pieces, mono for small loudspeakers
PIECES = {
    # the score
    'menu': P(SB, 'sb/nightfall.mp3', 'nightfall/', 'Nightfall', 4, 154, 'Main menu', '65,800 views, 1,160 likes on the artist\'s channel',
              'Solo strings and piano over a slow pulse: a theme one remembers, dark without being loud', fi=1.5, fo=9),
    'intro': P(AC, 'ac/chal.mp3', 'chal', 'Chal', 0, 52, 'Opening: an ordinary morning, cut off when the news breaks', '1,200 views (the artist\'s channel); chosen for the fit',
               'Hindi, "come on, let\'s go": twenty seconds of acoustic guitar under the narration, then a warm voice', fo=.6),
    'dusk': P(SB, 'sb/i-walk-with-ghosts.mp3', 'i-walk-with-ghosts/', 'I Walk With Ghosts', 0, 104, 'Walking the campus at dusk, now and then', 'no count from the artist\'s channel; several music channels carry it',
              'Wide and slow with no beat: lonely rather than frightening', fo=14, kb=SOFT),
    'night': P(KM, 'night_kevin-macleod_echoes-of-time-v2.mp3', 'Echoes%20of%20Time%20v2.mp3', 'Echoes of Time v2', 4, 108, 'Walking the campus in the dark, now and then', '171,000 views (artist\'s YouTube topic)',
               'Low bowls and long gaps: leaves room for the crickets and for what moves in the dark', fi=5, fo=14, kb=SOFT),
    'tension': P(KM, 'km/gathering-darkness.mp3', 'Gathering%20Darkness.mp3', 'Gathering Darkness', 0, 104, 'Before something happens', 'no count found; chosen for the fit',
                 'A low swell without a tune or a shrill top, so it can come back often', fi=3, fo=12, kb=SOFT),
    'horde_a': P(KM, 'km/volatile-reaction.mp3', 'Volatile%20Reaction.mp3', 'Volatile Reaction', 0, 154, 'Gate siege, Night Shift waves', '1.38 million views, 27,500 likes',
                 'Brass and big drums in seven: pushes, and never settles', fo=.3, loop=[46.32, 149.29], bar=[46.32, 2.7304]),
    'horde_b': P(KM, 'km/exit-the-premises.mp3', 'Exit%20the%20Premises.mp3', 'Exit the Premises', .5, 142, 'Generator and bus bay sieges, Night Shift waves', '2.88 million views, 45,400 likes',
                 'Electronic and fast: machines, engines, no time left', fo=.3, loop=[28.64, 137.40], bar=[28.64, 1.8436]),
    'horde_c': P(SB, 'sb/hour-of-the-witch.mp3', 'hour-of-the-witch/', 'Hour of the Witch', 56.56, 157, 'Sieges by night, Night Shift waves', '86,000 views, 1,800 likes',
                 'Gritty strings on a stamping pulse: the darkest of the three', fi=1, fo=.3, loop=[82.56, 152.56], bar=[82.56, 2.0]),
    'exam': P(KM, 'invigilator_kevin-macleod_stay-the-course.mp3', 'Stay%20the%20Course.mp3', 'Stay the Course', 0, 82, 'The exam hall', 'no count from the artist; chosen for the fit',
              '"A low rumble marks the seconds", says its composer: a clock and almost nothing else', fi=2, fo=.3, loop=[29.59, 77.59], bar=[29.59, 1.0], kb=SOFT),
    'hunt': P(KM, 'km/the-hive.mp3', 'The%20Hive.mp3', 'The Hive', 30, 146, 'The Proctor is near', 'no count found; chosen for the fit',
              'Ticking and whirring in a big room; a listening model hears "tick-tock", "clock" and "scary music"', fi=4, fo=.3, loop=[75.80, 141.43], bar=[75.80, 1.6405], kb=SOFT),
    'fight': P(SB, 'sb/juggernaut.mp3', 'juggernaut/', 'Juggernaut', 30.76, 221, 'The fight with the Proctor, in two stages and with its real ending', '164,000 views, 2,770 likes',
               'A march that climbs without a break: its first half is the fight, its second the end of it', fi=.4, fo=1,
               loop=[46.12, 107.56], loop2=[142.12, 188.20], bar=[46.12, 1.92], enter2=122.92, out=203.56),
    'booth': P(SB, 'booth_scott-buckley_in-this-moment.mp3', 'in-this-moment/', 'In This Moment', 0, 112, 'Meera\'s booth and the one dose', '29,500 views in four months',
               'One piano, close, with silence between the phrases: room for two voices', fo=12, kb=SOFT),
    'escort': P(SB, 'sb/race-the-sun.mp3', 'race-the-sun/', 'Race the Sun', 8, 156, 'The bus to the gate, before sunrise', '176,000 views, 2,670 likes',
                'Drive and hope at once, and the title is the scene', fi=1, fo=.3, loop=[62.00, 151.76], bar=[62.00, 1.9512]),
    'ending': P(SB, 'sb/snowfall.mp3', 'snowfall/', 'Snowfall', 0, 176, 'The register is read, the sun comes up', '556,000 views, 9,900 likes: the most watched of the artist\'s pieces compared',
                'A quiet piano that opens into full strings about when the bus leaves', fo=14),
    'credits': P(AC, 'ac/aaj-se.mp3', 'aaj-se', 'Aaj Se', 0, 150, 'Grade sheet', '12,200 views, 510 likes',
                 'Hindi, "from today": bells, then the brightest song of the set. Morning after the night', fo=9),
    'death': P(SB, 'sb/nightfall.mp3', 'nightfall/', 'Nightfall', 247.6, 261, 'Death screen', 'see the main menu', 'The last chord of the menu theme, ringing out', fo=2),
    'card': P(SB, 'sb/nightfall.mp3', 'nightfall/', 'Nightfall', 89.5, 98.5, 'Chapter cards', 'see the main menu', 'The theme on a solo cello, nine seconds', fi=.4, fo=4),
    # Meera's station, heard from small loudspeakers
    'air_tu': P(AC, 'ac/tu.mp3', 'tu', 'Tu', 0, 132, 'Campus radio', '59,500 views, 1,320 likes: the most watched of the artist\'s songs compared', 'Hindi lo-fi, soft and slow: the lounge at night', fo=8, kb=AIR),
    'air_main': P(AC, 'ac/main-kabhi-bhi.mp3', 'main-kabhi-bhi', 'Main Kabhi Bhi', 0, 132, 'Campus radio', '25,100 views, 1,050 likes', 'Hindi ballad with strings and hand drums', fo=8, kb=AIR),
    'air_3am': P(AC, 'ac/3am-hai-koi-nahin.mp3', '3am-hai-koi-nahin', '3AM // Hai Koi Nahin', 0, 126, 'Campus radio', 'no count found; chosen for the fit', 'Hindi, "there is nobody", with a line about living corpses: what a radio would play to this campus', fo=8, kb=AIR),
    'air_beparvah': P(AC, 'ac/beparvah.mp3', 'beparvah', 'Beparvah', 0, 126, 'Campus radio', '16,800 views, 470 likes', 'Hindi indie rock, "carefree"', fo=8, kb=AIR),
    'air_once': P(('Josh Woodward', 'CC BY 3.0', 'https://freemusicarchive.org/music/Josh_Woodward/'), 'fma/josh-woodward-once-tomorrow.mp3', 'Breadcrumbs/JoshWoodward-Breadcrumbs-09-OnceTomorrow', 'Once Tomorrow', 0, 128, 'Campus radio',
                  '42,000 listens with its instrumental version on Free Music Archive (2017)', 'English, voice and acoustic guitar', fo=8, kb=AIR),
    'air_owl': P(('Broke For Free', 'CC BY 3.0', 'https://freemusicarchive.org/music/Broke_For_Free/Directionless_EP/'), 'fma/broke-for-free-night-owl.mp3', 'Broke_For_Free_-_Directionless_EP_-_01_Night_Owl', 'Night Owl', 0, 110, 'Campus radio',
                 '543,000 listens, 1,480 favourites: the most played CC BY track of Free Music Archive (2017)', 'Instrumental lo-fi between the songs', fo=8, kb=AIR),
    'stage': P(AC, 'ac/deewanapan-hai.mp3', 'deewanapan-hai', 'Deewanapan Hai', 0, 132, 'The fest stage in the auditorium', '11,700 views, 600 likes', 'Hindi rock with strings: the band\'s backing track, still running', fo=8, kb=AIR),
}
AIM = -20.0  # LUFS of every piece; score.ts and radio.ts set how loud each one plays

def run(*a): return subprocess.run(a, capture_output=True, check=True)
def load(f, a, b, ch):
    x = np.frombuffer(run('ffmpeg', '-v', 'error', '-i', f, '-ac', str(ch), '-ar', '48000', '-f', 'f32le', '-').stdout, np.float32).reshape(-1, ch)
    return x[int(a * 48000):int(b * 48000)].copy()

def build():
    import pyloudnorm
    os.makedirs(OUT, exist_ok=True)
    meta, total, keep = {}, 0, {'index.json'}
    for n, m in PIECES.items():
        kb = m.get('kb', LOUD); air = kb == AIR; x = load(os.path.join(RAW, m['file']), m['a'], m['b'], 1 if air else 2); L = len(x) / 48000
        for k, s in (('fi', 1), ('fo', -1)):
            w = int(m.get(k, .005) * 48000); r = np.sin(np.linspace(0, np.pi / 2, w))[:, None]
            if s > 0: x[:w] *= r
            else: x[-w:] *= r[::-1]
        g = AIM - pyloudnorm.Meter(48000).integrated_loudness(np.repeat(x, 2, 1) if air else x)
        x = x * 10 ** (g / 20); pk = float(np.abs(x).max())
        if pk > .84: x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .14 * np.tanh((np.abs(x) - .7) / .14)), x)  # rare peaks only
        p = os.path.join(OUT, f'{n}.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', str(x.shape[1]), '-i', '-', '-ar', '32000' if air else '48000', '-c:a', 'libmp3lame', '-b:a', f'{kb}k',
                        '-reservoir', '0', '-compression_level', '0', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', p], input=x.astype(np.float32).tobytes(), check=True)
        d = open(p, 'rb').read(); total += len(d); keep.add(f'{n}.mp3')
        q = {'v': hashlib.sha1(d).hexdigest()[:8], 's': round(L, 3)}
        for k in ('loop', 'loop2'):
            if k in m: q[k] = [round(t - m['a'], 3) for t in m[k]]
        for k in ('enter2', 'out'):
            if k in m: q[k] = round(m[k] - m['a'], 3)
        if 'bar' in m: q['bar'] = [round((m['bar'][0] - m['a']) % m['bar'][1], 4), m['bar'][1]]
        meta[n] = q
        print(f"{n:13s} {L:5.0f} s {len(d) / 1e6:.2f} MB gain {g:+.1f} dB peak {20 * np.log10(pk):+.1f}")
    for f in os.listdir(OUT):
        if f not in keep: os.remove(os.path.join(OUT, f))
    json.dump(meta, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    print(f'music: {len(PIECES)} pieces, {total / 1e6:.2f} MB')

def table():
    """for docs/AUDIO_CREDITS.md"""
    deed = lambda l: f"[{l}](https://creativecommons.org/licenses/by/{l.split()[-1]}/)"
    return (f'Sources and licences read on {SEEN}. All pieces are excerpts, levelled, some looped.\n\n| Where | Piece | Artist | Licence | How well liked | Why this one |\n|---|---|---|---|---|---|\n'
            + '\n'.join(f"| {m['use']} (`{n}`) | [{m['title']}]({m['page']}) | {m['by']} | {deed(m['lic'])} | {m['liked']} | {m['why']} |" for n, m in PIECES.items()) + '\n')

def readme():
    out = []
    for by in dict.fromkeys(m['by'] for m in PIECES.values()):
        L = [m for m in PIECES.values() if m['by'] == by]; home = re.match(r'https://[^/]+', L[0]['page']).group(0)
        out.append(f"  {by} ([{home[8:].replace('www.', '')}]({home}), [{L[0]['lic']}](https://creativecommons.org/licenses/by/{L[0]['lic'].split()[-1]}/)): " + ', '.join(f'"{t}"' for t in dict.fromkeys(m['title'] for m in L)) + '.')
    return '\n'.join(out)

if __name__ == '__main__': build()
