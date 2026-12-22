// lock-diff.mjs self-test (review m0-part1 finding 16): `node _selftest/lock-diff.selftest.mjs`.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, finish, runTool, scratch, writeJson } from './lib.mjs';

const T = 'lock-diff.mjs';
const dir = scratch('lock-diff');
const p = (f) => path.join(dir, f);
const lock = (edit) => {
  const l = {
    name: 'app', lockfileVersion: 3, requires: true,
    packages: {
      '': { name: 'app', dependencies: { '@rankingcoach/vanguard': '5.0.0-rc.1' } },
      'node_modules/@rankingcoach/vanguard': { version: '5.0.0-rc.1', resolved: 'https://r/v.tgz', integrity: 'sha512-A', dependencies: { foo: '^1.0.0' } },
      'node_modules/foo': { version: '1.0.0', resolved: 'https://r/foo.tgz', integrity: 'sha512-F', license: 'MIT' },
    },
  };
  edit?.(l);
  return l;
};
const before = writeJson(p('before.json'), lock());
const V = 'node_modules/@rankingcoach/vanguard';

expect('npm: the contract change (version, resolved, integrity, root specifier) passes', runTool(T, [before, writeJson(p('ok.json'), lock((l) => {
  Object.assign(l.packages[V], { version: '5.0.0-rc.1', resolved: 'file:../packs/v.tgz', integrity: 'sha512-B' });
  l.packages[''].dependencies['@rankingcoach/vanguard'] = 'file:../packs/v.tgz';
}))]), 0, 'PASS');
expect("npm: only Vanguard's dependencies.foo range changed fails", runTool(T, [before, writeJson(p('dep.json'), lock((l) => { l.packages[V].dependencies.foo = '^2.0.0'; }))]), 1, 'dependencies.foo');
expect('npm: the same change passes when the milestone names foo (--allow foo)', runTool(T, [before, p('dep.json'), '--allow', 'foo']), 0, 'PASS');
expect('npm: another field of the Vanguard entry fails', runTool(T, [before, writeJson(p('lic.json'), lock((l) => { l.packages[V].license = 'UNLICENSED'; }))]), 1, 'license');
expect('npm: reordered properties of an unchanged package are no change', runTool(T, [before, writeJson(p('order.json'), lock((l) => {
  const f = l.packages['node_modules/foo'];
  l.packages['node_modules/foo'] = { license: f.license, integrity: f.integrity, resolved: f.resolved, version: f.version };
}))]), 0, 'no change');
expect('npm: a lockfile setting change fails', runTool(T, [before, writeJson(p('req.json'), lock((l) => { l.requires = false; }))]), 1, '(lockfile)');

const yaml = (body) => `lockfileVersion: '9.0'\nimporters:\n  .:\n    dependencies: {}\n${body}`;
writeFileSync(p('b.yaml'), yaml('packages: {foo@1.0.0: {}}\n'));
writeFileSync(p('a.yaml'), yaml('packages: {foo@2.0.0: {}}\n'));
expect('pnpm: a flow-mapping change foo@1 -> foo@2 fails', runTool(T, [p('b.yaml'), p('a.yaml')]), 1, 'foo');
writeFileSync(p('a2.yaml'), yaml('packages:\n  foo@1.0.0: {}\n'));
expect('pnpm: flow and block style of the same data are no change', runTool(T, [p('b.yaml'), p('a2.yaml')]), 0, 'no change');
const pn = (archive, integrity, dep = '2.30.0') => `lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      '@rankingcoach/vanguard':
        specifier: file:${archive}
        version: file:${archive}(react@19.2.0)
packages:
  '@rankingcoach/vanguard@file:${archive}':
    resolution: {integrity: ${integrity}, tarball: file:${archive}}
    version: 5.0.0-rc.1
snapshots:
  '@rankingcoach/vanguard@file:${archive}(react@19.2.0)':
    dependencies:
      date-fns: ${dep}
`;
writeFileSync(p('pb.yaml'), pn('../a/v.tgz', 'sha512-A'));
writeFileSync(p('pa.yaml'), pn('../b/v.tgz', 'sha512-B'));
expect('pnpm: another archive path and integrity pass', runTool(T, [p('pb.yaml'), p('pa.yaml')]), 0, 'PASS');
writeFileSync(p('pc.yaml'), pn('../b/v.tgz', 'sha512-B', '2.30.1'));
expect("pnpm: a changed dependency in Vanguard's snapshot fails", runTool(T, [p('pb.yaml'), p('pc.yaml')]), 1, 'dependencies.date-fns');
writeFileSync(p('bad.yaml'), "lockfileVersion: '9.0'\npackages: {foo: [\n");
expect('pnpm: unreadable YAML is an error (exit 2), not "no change"', runTool(T, [p('b.yaml'), p('bad.yaml')]), 2, 'cannot read');
finish('lock-diff');
