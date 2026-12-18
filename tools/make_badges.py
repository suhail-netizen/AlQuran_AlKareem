#!/usr/bin/env python3
"""
Draws the apps-menu badges (launcher/brand/badges/<app>-light.svg and <app>-dark.svg):
an 8-point star with a gold rim, the waqf's double gold squares, and a gold line icon per app.
Each app's star is filled with its family colour (FAMILY: green = Quran/Hadith, blue = Prayer/Calendar,
red = Live/Weather; Suhail, Dec 16 2026), a deeper shade in dark mode (launcher.css shows one of the two).
Run:  python tools/make_badges.py
To add an app, add its icon to ICONS (drawn in a box about -22..22 around the centre, gold #D4AE62)
and its family to FAMILY (and its folder to ICON_DIRS, which also writes the app's icon.svg); also add the two files to FILES in launcher/sw.js.
"""
import math, os
G='#D4AE62'
def badge_path(r, c):
    pts=[(r*math.cos(math.radians(k*45-90)), r*math.sin(math.radians(k*45-90))) for k in range(8)]
    d=f'M{pts[0][0]:.2f} {pts[0][1]:.2f}'
    for k in range(1,9):
        a=math.radians(k*45-90-22.5); cx,cy=c*math.cos(a), c*math.sin(a)
        x,y=pts[k%8]; d+=f' Q{cx:.2f} {cy:.2f} {x:.2f} {y:.2f}'
    return d+'Z'
ICONS={
 'quran': f'''<g transform="translate(0 -6)" stroke="{G}" stroke-linejoin="round" stroke-linecap="round">
   <path d="M-17 12 L15 30 M17 12 L-15 30" stroke-width="3"/>
   <path d="M0 20 L3 23 L0 26 L-3 23Z" fill="FILLB" stroke-width="1.2"/>
   <g fill="FILLB" stroke-width="2.2">
     <path d="M0 -4 C-8 -11 -17 -11 -25 -6 L-23 10 C-15 5 -7 6 0 13 Z"/>
     <path d="M0 -4 C8 -11 17 -11 25 -6 L23 10 C15 5 7 6 0 13 Z"/>
   </g>
   <g fill="none" stroke-width="1.1">
     <path d="M-3 -1 C-9 -6 -16 -6 -21 -3 M-3 3 C-9 -2 -16 -2 -21 1 M-3 7 C-9 2 -15 2 -20 5"/>
     <path d="M3 -1 C9 -6 16 -6 21 -3 M3 3 C9 -2 16 -2 21 1 M3 7 C9 2 15 2 20 5"/>
   </g>
   <path d="M0 13 C-7 8 -15 8 -24 12 M0 13 C7 8 15 8 24 12" fill="none" stroke-width="1.6"/>
   <path d="M0 -4 V13" stroke-width="1.6"/></g>''',
 'hadith': f'''<g fill="none" stroke="{G}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
   <path d="M-18 -16 H6 V16 H-18 Z"/><path d="M-18 -16 a3 3 0 0 0 0 6 M6 16 a3 3 0 0 0 0 -6"/>
   <path d="M-13 -8H1M-13 -3H1M-13 2H1M-13 7H-4" stroke-width="1.4"/>
   <path d="M22 -22 C12 -20 6 -10 4 4 C10 -2 18 -10 22 -22Z"/><path d="M4 4 L1 10"/></g>''',
 'prayer': f'''<path d="M-4 -20 A18 18 0 1 0 14 8 A14 14 0 1 1 -4 -20Z" fill="{G}"/>
   <g fill="none" stroke="{G}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
   <path d="M2 20 V10 Q2 2 10 -1 Q18 2 18 10 V20 Z"/><path d="M10 -1 V-5"/><path d="M-2 20 H22"/>
   <path d="M20 20 V-8 M18 -8 H22 M20 -8 L20 -13"/></g>''',
 'calendar': f'''<g fill="none" stroke="{G}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
   <rect x="-19" y="-14" width="38" height="33" rx="3"/><path d="M-19 -5 H19"/><path d="M-10 -19 V-10 M10 -19 V-10"/></g>
   <g fill="{G}">{''.join(f'<circle cx="{x}" cy="{y}" r="2"/>' for y in (2,9,15) for x in (-12,-4,4,12) if (x,y)!=(12,15))}</g>
   <path d="M11 10 A5 5 0 1 0 15 18 A4 4 0 1 1 11 10Z" fill="{G}"/>''',
 'radio': f'''<g fill="none" stroke="{G}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
   <path d="M-5 22 V-2 H5 V22 Z"/><path d="M-6 -2 Q0 -12 6 -2"/><path d="M0 -10 V-15"/><path d="M-5 8 H5"/>
   <path d="M-11 -10 A13 13 0 0 0 -11 6 M11 -10 A13 13 0 0 1 11 6"/>
   <path d="M-17 -15 A21 21 0 0 0 -17 11 M17 -15 A21 21 0 0 1 17 11" stroke-width="1.6"/><path d="M-12 22 H12"/></g>''',
 'weather': f'''<g fill="none" stroke="{G}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
   <circle cx="-6" cy="-6" r="8"/><path d="M-6 -20V-17M-6 5V8M-20 -6H-17M-18 -16L-16 -14M6 -16L4 -14M-18 4L-16 2"/>
   <path d="M-6 18 H14 A7 7 0 0 0 14 4 A9 9 0 0 0 -3 6 A6 6 0 0 0 -6 18Z" fill="FILLB"/></g>''',
 'notes': f'''<g fill="none" stroke="{G}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
   <rect x="-18" y="-20" width="28" height="40" rx="3" fill="FILLB"/>
   <path d="M-22 -13H-14M-22 -5H-14M-22 3H-14M-22 11H-14" stroke-width="2"/>
   <path d="M-8 -11H4M-8 -4H4M-8 3H0" stroke-width="1.4"/>
   <path d="M19 -19 L24 -14 L7 8 L0 11 L2 4 Z" fill="FILLB"/><path d="M15 -14 L20 -9"/></g>''',
}
def svg(app, fill):
    grads={'green':('#2a7a54','#123a28'), 'blue':('#34509e','#121d45'), 'red':('#9a3236','#4a1215'),
           'green-dark':('#1f5c3f','#0b2418'), 'blue-dark':('#26397a','#0c1430'), 'red-dark':('#7b2326','#2e0a0c')}
    a,b=grads[fill]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="-52 -52 104 104">
<defs><radialGradient id="g" cx="0" cy="-10" r="55" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></radialGradient>
<linearGradient id="au" x1="0" y1="-50" x2="0" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ecd296"/><stop offset=".5" stop-color="#d4ae62"/><stop offset="1" stop-color="#a8833c"/></linearGradient></defs>
<path d="{badge_path(50,40)}" fill="url(#au)"/>
<path d="{badge_path(46.5,37.2)}" fill="url(#g)"/>
<path d="{badge_path(42.5,34)}" fill="none" stroke="#d4ae62" stroke-width=".9"/>
<rect x="-30" y="-30" width="60" height="60" fill="none" stroke="#d4ae62" stroke-width=".7" opacity=".55" transform="rotate(45)"/>
<rect x="-30" y="-30" width="60" height="60" fill="none" stroke="#d4ae62" stroke-width=".7" opacity=".55"/>
<g fill="#d4ae62">{''.join(f'<path d="M0 -40 L2 -37 L0 -34 L-2 -37Z" transform="rotate({k*45})"/>' for k in range(8))}</g>
<g transform="scale(0.95)">{ICONS[app].replace('FILLB', b)}</g></svg>'''
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'launcher', 'brand', 'badges')
os.makedirs(OUT, exist_ok=True)
FAMILY={'quran':'green', 'hadith':'green', 'notes':'green', 'prayer':'blue', 'calendar':'blue', 'radio':'red', 'weather':'red'}
for app in ICONS:
    fam=FAMILY.get(app, 'green')
    for mode, fill in (('light', fam), ('dark', fam + '-dark')):
        with open(os.path.join(OUT, f'{app}-{mode}.svg'), 'w', encoding='utf-8') as f:
            f.write(svg(app, fill) + '\n')
# Each app's own icon.svg (browser tab / installed icon) is the same light badge, so an app has one icon everywhere.
ICON_DIRS={'hadith':['hadith'], 'notes':['notes'], 'prayer':['prayer'], 'calendar':['calendar'], 'radio':['radio', 'tv'], 'weather':['weather']}
LAUNCHER=os.path.join(OUT, '..', '..')
for app, dirs in ICON_DIRS.items():
    for d in dirs:
        with open(os.path.join(LAUNCHER, d, 'icon.svg'), 'w', encoding='utf-8') as f:
            f.write(svg(app, FAMILY[app]) + '\n')
print('Wrote', len(ICONS) * 2, 'badges to', os.path.normpath(OUT))
