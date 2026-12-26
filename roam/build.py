"""Joins the roaming Zonko into the one file the app loads. Usage: python3 build.py"""
import pathlib
here = pathlib.Path(__file__).parent
parts = [(here / f).read_text().rstrip() for f in ['pictures.js', 'arms.js', 'tricks.js', 'goo.js', 'zonko.js']]
(here.parent / 'zonko/hooks/roamer.js').write_text('// Built from roam/ by roam/build.py. Change it there.\n' + '\n'.join(parts) + '\n')
