#!/usr/bin/env python3
"""Resolve the seven reviewed PrivaTools merge conflicts. Dry-run by default."""
import argparse
import re
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--apply', action='store_true', help='Write and stage reviewed resolutions; no commit')
args = parser.parse_args()

def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()

paths = {
    'src/components/CategoryLandingPage.tsx': ['both'],
    'src/components/SiteLayout.tsx': ['ours'],
    'src/components/ToolPageFrame.tsx': ['ours'],
    'src/lib/site-url.ts': ['theirs'],
    'src/pages/about.tsx': ['ours'],
    'tests/e2e/application.spec.ts': ['theirs'],
    'tests/site-url.test.mjs': ['theirs', 'theirs'],
}

def require(condition, message):
    if not condition:
        raise SystemExit('STOP: ' + message)

def replace_once(s, old, new, p):
    require(s.count(old) == 1, f'{p}: expected exactly one match for {old!r}')
    return s.replace(old, new, 1)

require(git('branch', '--show-current') == 'development/pt-unified', 'Wrong branch')
require(git('rev-parse', 'HEAD') == '53704766b9d8591455f47a2c5b3c635c609309a1', 'Unexpected redesign commit')
require(git('rev-parse', 'MERGE_HEAD') == '975dfb179cb76c3291521557d269c4c1fd3f6085', 'Unexpected restoration commit')
require(set(git('diff', '--name-only', '--diff-filter=U').splitlines()) == set(paths), 'Conflict list differs from reviewed report')
root = Path(git('rev-parse', '--show-toplevel'))
pattern = re.compile(r'^<<<<<<< [^\n]*\n(.*?)(?:^\|\|\|\|\|\|\| [^\n]*\n.*?)?^=======\n(.*?)^>>>>>>> [^\n]*(?:\n|$)', re.M | re.S)
marker = re.compile(r'^(?:<<<<<<< |\|\|\|\|\|\|\| |=======\s*$|>>>>>>> )', re.M)
outputs = {}
originals = {}
for p, choices in paths.items():
    s = (root / p).read_text()
    originals[p] = s
    found = list(pattern.finditer(s))
    require(len(found) == len(choices), f'{p}: unexpected conflict block count')
    iterator = iter(choices)
    def choose(m):
        choice = next(iterator)
        return m[1] if choice == 'ours' else m[2] if choice == 'theirs' else m[1] + m[2]
    s = pattern.sub(choose, s)
    require(not marker.search(s), f'{p}: unresolved conflict markers')
    if p.endswith('CategoryLandingPage.tsx'):
        require(all(x in s for x in ['workflows[name]', 'matches.length === 0', 'Browse all tools']), f'{p}: missing merged features')
    if p.endswith('SiteLayout.tsx'):
        require(all(x in s for x in ['CategoryNavigation', 'ThemeToggle', 'refresh-search-link']), f'{p}: redesign missing')
    if p.endswith('ToolPageFrame.tsx'):
        imp = "import { useRouter } from 'next/router';\n"
        require(s.count(imp) in (1, 2), f'{p}: unexpected router imports')
        if s.count(imp) == 2:
            s = s.replace(imp, '', 1)
        s = replace_once(s, '  const router = useRouter();', '  const router = useRouter();\n  const example = toolExamples[router.pathname];', p)
        require('import { toolExamples }' in s, f'{p}: missing tool examples import')
        # The non-conflicting example rendering should already have been merged by Git.
        require(len(re.findall(r'\bexample\b', s)) > 1, f'{p}: tool example rendering missing; inspect full file')
        require('ToolGlyph' in s, f'{p}: missing redesign glyph')
    if p.endswith('site-url.ts'):
        require("'/about', '/contact', '/privacy', '/terms'" in s, f'{p}: sitemap contact route missing')
    if p.endswith('pages/about.tsx'):
        s = replace_once(s, 'PrivaTools brings together {productTools.length} free browser tools', 'Created by Asif Bajeer, PrivaTools brings together {productTools.length} free browser tools', p)
        s = replace_once(s, '      </div>\n    </main>', '        <section><h2>Help improve a tool</h2><p>If a result appears incorrect, send a <Link href="/contact">feedback message</Link> with the tool name and steps you took. Use a small, non-sensitive example.</p></section>\n      </div>\n    </main>', p)
    if p.endswith('application.spec.ts'):
        require("await expect(page.getByRole('heading', { name: 'About PrivaTools' })).toBeVisible();" in s, f'{p}: missing heading test')
    if p.endswith('site-url.test.mjs'):
        s = replace_once(s, 'homepage, about, privacy and terms', 'homepage, about, contact, privacy and terms', p)
        s = replace_once(s, '   assert.equal(routes.length, 40);' if '   assert.equal(routes.length, 40);' in s else '  assert.equal(routes.length, 40);', "  assert.equal(routes.length, 40);\n  assert.ok(routes.includes('/contact'));", p)
        require('new Set(routes).size, 40' in s and 'length, 40' in s, f'{p}: incorrect sitemap expectations')
    outputs[p] = s
    print('READY', p)

if not args.apply:
    print('\nDRY RUN PASS: seven resolutions prepared in memory. Nothing changed.')
    print('Run again with --apply to write and stage the resolutions.')
    raise SystemExit(0)

# Save original conflicted working copies outside the repository.
import tempfile
backup = Path(tempfile.mkdtemp(prefix='pt-00e-'))
for p, s in originals.items():
    target = backup / p
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(s)
for p, s in outputs.items():
    (root / p).write_text(s)
subprocess.run(['git', 'add', '--', *paths], cwd=root, check=True)
require(not git('diff', '--name-only', '--diff-filter=U'), 'Some conflicts remain')
print('\nRESOLVED AND STAGED. Original conflicted copies:', backup)
print('No commit, push or deployment performed.')
subprocess.run(['git', 'diff', '--cached', '--check'], cwd=root, check=True)
print('STAGED DIFF CHECK PASS')
