import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { beforeAll, expect, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { applyStoryColorScheme } from '../../.storybook/story-color-scheme';
import { VanguardThemeProvider } from '../../src/core/VanguardThemeProvider/VanguardThemeProvider';
import { deviceService } from '../../src/services/device.service';
import { keepMuiCompatLast } from '../../src/styles/keep-mui-compat-last';
import registry from '../../src/vanguard-config/knobs.registry.json';
import { VANGUARD_PRESET_SWITCH } from '../../src/vanguard-config/knobs.generated';
import '../../src/vanguard-config/vanguard-tokens.generated.css';
import '../../src/styles/mui-compat.scss';
import { invalidWitnessValue, witnessDeclaration } from './css-value';
import initialValues from './initial-values.json';
import { linkReaders, plans, readPaint, targetIdentity, visible, type Probe, type ReaderState } from './measure';
import { storyModules } from './stories';
import witnessMatrix from './witnesses.json';

type Scheme = 'light' | 'dark';
type FixtureWitness = [story: string, scheme: Scheme, state: ReaderState, property: string];
type BrowserKnob = (typeof registry.knobs)[number] & { verifiedAlone?: boolean };
type Case = { knob: BrowserKnob; state: ReaderState; property: string; family: string; mobile: boolean; scheme: Scheme };
type StoryShape = {
  args?: Record<string, unknown>;
  component?: React.ComponentType<any>;
  render?: (args: Record<string, unknown>, context: Record<string, unknown>) => React.ReactNode;
};

const browser = commands as unknown as {
  knobSweepTabs: () => Promise<number>;
  knobSweepPark: () => Promise<void>;
  knobSweepPointer: (x: number, y: number) => Promise<void>;
  knobSweepKeyboard: () => Promise<void>;
};

// The standalone status spec validates these JSON fixture tuples.
const witnesses = witnessMatrix as unknown as Record<string, FixtureWitness[]>;
const verified = (registry.knobs as BrowserKnob[]).filter((knob) => knob.verifiedAlone === true);
const byFixture = new Map<string, Case[]>();

for (const knob of verified) {
  for (const [fixture, scheme, state, property] of witnesses[knob.id] ?? []) {
    const cases = byFixture.get(fixture) ?? [];
    cases.push({ knob, state, property, scheme, family: knob.id.split('.')[0], mobile: /mobile/i.test(knob.id) });
    byFixture.set(fixture, cases);
  }
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const focusable = 'button,input,textarea,select,a[href],[tabindex],[contenteditable]';

async function focus(node: HTMLElement) {
  await browser.knobSweepPark();
  await browser.knobSweepKeyboard();
  node.focus({ preventScroll: true });
}

async function hover(node: HTMLElement) {
  node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const rect = node.getBoundingClientRect();
  const x = Math.max(1, Math.min(innerWidth - 1, rect.x + rect.width / 2));
  const y = Math.max(1, Math.min(innerHeight - 1, rect.y + rect.height / 2));
  await browser.knobSweepPointer(x, y);
}

async function setState(node: HTMLElement, state: ReaderState) {
  if (state === 'focus') {
    const target = node.matches(focusable) ? node : node.querySelector<HTMLElement>(focusable);
    if (!target || !visible(target)) return false;
    await focus(target);
    return target.matches(':focus-visible') || node.matches(':focus-within');
  }
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (state === 'rest') {
    await browser.knobSweepPark();
    return true;
  }
  await hover(node);
  return node.matches(':hover');
}

async function openOverlay(cases: Case[], host: HTMLElement) {
  if (cases.some(({ family }) => family === 'datePicker') &&
      !document.querySelector('[data-slot=date-calendar]')) {
    const field = host.querySelector<HTMLElement>('[role=group],button[aria-label*="date"]');
    if (field && visible(field)) {
      await userEvent.click(field, { timeout: 1_500 });
      await frame();
    }
  } else if (cases.some(({ family }) => ['tooltip', 'popover', 'overlaySurfaces'].includes(family)) &&
      !document.querySelector('[role=tooltip]')) {
    const trigger = host.querySelector<HTMLElement>('button,[data-slot=tooltip-trigger]');
    if (trigger && visible(trigger)) {
      await focus(trigger);
      await hover(trigger);
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
}

async function fixtureComponent(fixture: string) {
  const [file, name] = fixture.split('#');
  const load = storyModules[file];
  if (!load) throw new Error(`Missing standalone knob fixture ${fixture}`);
  const exported = await load();
  const meta = exported.default as StoryShape;
  const story = exported[name] as StoryShape | undefined;
  if (!story) throw new Error(`Missing standalone knob story ${fixture}`);
  const args = { ...meta?.args, ...story.args };
  const render = story.render ?? meta?.render;
  const Component = meta?.component;
  if (render) {
    return function StoryFixture() {
      return render(args, {
        name, id: name, title: file, args, component: Component,
        globals: { theme: 'light' }, parameters: { layout: 'fullscreen' }, canvasElement: document.body,
      });
    };
  }
  if (!Component) throw new Error(`Standalone knob story lacks a renderer ${fixture}`);
  return () => <Component {...args} />;
}

const presetSwitch = VANGUARD_PRESET_SWITCH;
const defaultLook = presetSwitch.values.default;
const switchSelector = `${presetSwitch.element}[${presetSwitch.attribute}=${JSON.stringify(defaultLook)}]`;
const switchNode = () => document.querySelector<HTMLElement>(presetSwitch.element)!;

function declarations(style: CSSStyleDeclaration) {
  return new Map(Array.from(style, (name) => [
    name, [style.getPropertyValue(name), style.getPropertyPriority(name)],
  ] as const));
}

function setSingleOverride(style: CSSStyleDeclaration, token: string, value: string) {
  // Compare authored declarations. Defaults may already equal the override and dependent computed aliases can change.
  const baseline = declarations(style);
  style.setProperty(token, value);
  const current = declarations(style);
  const changed = [...new Set([...baseline.keys(), ...current.keys()])].filter(
    (name) => !same(baseline.get(name), current.get(name)),
  );
  expect(changed, `only ${token} changes in the override rule`).toEqual([token]);
}

function distinguishingValues(property: string, input: string) {
  const values: string[] = [];
  if (/color|background|fill|stroke|shadow|outline|border/.test(property)) {
    values.push('rgb(1 93 227 / 0.77)', '3px solid rgb(1 93 227)', '0 0 0 9px rgb(1 93 227)');
  }
  if (/font-family|^font$/.test(property)) values.push('monospace');
  if (/weight/.test(property)) values.push('900');
  if (/background-image/.test(property)) values.push('linear-gradient(rgb(1 93 227), transparent)');
  if (/filter/.test(property)) values.push('blur(9px)');
  if (/display|flex|grid|align|justify|place|position|overflow|visibility/.test(property)) {
    values.push('block', 'absolute', 'row-reverse', 'column', 'center', 'end');
  }
  if (/transform/.test(property)) values.push('scale(1.05)', '97deg');
  if (/opacity|line-height/.test(property) || input.includes('%')) values.push('0.37', '37%');
  return [...values, '97px', '3px', '33%'];
}

const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

function validateResolvedValue(probe: Probe, id: string, classic: string, resolved: string, scheme: Scheme) {
  const el = document.createElement('span');
  el.style.visibility = 'hidden';
  el.style.pointerEvents = 'none';
  probe.node.parentElement!.appendChild(el);
  const value = witnessDeclaration(id, probe.property, classic);
  const resolvedValue = witnessDeclaration(id, probe.property, resolved);
  const declaration = { ...probe, pseudo: null };
  try {
    el.style.setProperty(probe.property, value);
    const written = el.style.getPropertyValue(probe.property);
    const computed = readPaint(declaration, el);
    const missing = `--vg-never-defined-${crypto.randomUUID()}`;
    el.style.setProperty(probe.property, `var(${missing})`);
    const initial = readPaint(declaration, el);
    const label = `${id} must be a valid resolved ${probe.property} value in ${scheme}`;
    expect.soft(written !== '' && CSS.supports(probe.property, resolvedValue), label).toBe(true);
    const matchesInitial = same(computed, initial);
    if (matchesInitial) {
      const approved = (initialValues as Record<string, Record<string, string>>)[id]?.[probe.property];
      expect.soft(approved, `initial marker ${JSON.stringify([id, probe.property, classic])}`).toBe(classic);
    }
    return matchesInitial;
  } finally {
    el.remove();
  }
}

async function isolate(caseData: Case, candidates: Probe[], override: CSSStyleDeclaration) {
  const found: { probe: Probe; got: Record<string, string>; identity: string }[] = [];
  const { knob, state, scheme } = caseData;
  if (knob.kind !== 'token' || typeof knob.classic !== 'string' || !knob.var) {
    throw new Error(`Standalone knob is missing a CSS value or property: ${knob.id}`);
  }
  let matchesInitial = false;
  let observableInitial = false;
  for (const probe of candidates) {
    const node = probe.node;
    if (!await setState(node, state)) continue;
    const stock = readPaint(probe, node);
    if (!stock) continue;
    setSingleOverride(override, knob.var, knob.classic);
    const got = readPaint(probe, node);
    const switchValue = getComputedStyle(switchNode()).getPropertyValue(knob.var).trim();
    const probeMatchesInitial = validateResolvedValue(probe, knob.id, knob.classic, switchValue, scheme);
    if (got && probeMatchesInitial) {
      matchesInitial = true;
      observableInitial ||= !same(stock, got);
    }
    override.setProperty(knob.var, invalidWitnessValue);
    const invalid = readPaint(probe, node);
    let reached = got !== null && !same(stock, got);
    if (got && (!reached || probeMatchesInitial || same(invalid, got))) {
      reached = false;
      // A restore may already match stock. Prove the fixture exercises the reader with a distinct CSS value.
      for (const marker of distinguishingValues(probe.property, knob.classic)) {
        if (!CSS.supports(probe.property, witnessDeclaration(knob.id, probe.property, marker))) continue;
        override.setProperty(knob.var, marker);
        if (!same(readPaint(probe, node), got)) {
          reached = true;
          break;
        }
      }
    }
    override.removeProperty(knob.var);
    if (!got || !reached) continue;
    expect.soft(switchValue, `${knob.id} resolves on the switch in ${scheme}`).not.toBe('');
    found.push({ probe, got, identity: targetIdentity(node) });
  }
  expect.soft(!matchesInitial || observableInitial, `no observable effect ${JSON.stringify([knob.id, caseData.property])}`).toBe(true);
  return found;
}

beforeAll(async () => {
  expect(await browser.knobSweepTabs()).toBe(1);
});

test('every verified registry token has a live fixture witness', () => {
  const missing = verified.filter((knob) => !witnesses[knob.id]?.length).map((knob) => knob.id);
  expect(missing).toEqual([]);
});

test.each([...byFixture])('%s restores the verified knobs', async (fixture, cases) => {
  const Fixture = await fixtureComponent(fixture);
  const oldScheme = document.documentElement.getAttribute('data-color-scheme');
  const oldColorScheme = document.documentElement.style.colorScheme;
  const oldClientWidth = deviceService.clientWidth;
  const priorBodyChildren = new Set([...document.body.children]);
  const host = document.body.appendChild(document.createElement('main'));
  Object.assign(host.style, { width: 'min(980px, 94vw)', margin: '28px' });
  const root = createRoot(host);
  const overlay = document.head.appendChild(document.createElement('style'));
  overlay.textContent = '@layer vanguard.defaults, vanguard.preset, vanguard.config; ' +
    `@layer vanguard.config { ${switchSelector} {} }`;
  const layer = overlay.sheet!.cssRules[1] as CSSGroupingRule;
  const override = (layer.cssRules[0] as CSSStyleRule).style;
  const motion = document.head.appendChild(document.createElement('style'));
  motion.textContent = '*,*::before,*::after { animation-duration:0s !important; transition-duration:0s !important; }';
  const render = (preset: 'default' | 'classic') => flushSync(() => root.render(
    <VanguardThemeProvider config={{ preset, ownSwitch: true }}><Fixture /></VanguardThemeProvider>,
  ));
  try {
    for (const mobile of [false, true]) {
      for (const scheme of ['light', 'dark'] as const) {
        const relevant = cases.filter((entry) => entry.mobile === mobile && entry.scheme === scheme);
        if (!relevant.length) continue;
        const width = mobile ? 390 : 1280;
        await page.viewport(width, 950);
        deviceService.clientWidth = width;
        applyStoryColorScheme(scheme, document);
        render('default');
        keepMuiCompatLast();
        await document.fonts.ready;
        await frame();
        await openOverlay(relevant, host);
        expect(switchNode().getAttribute(presetSwitch.attribute)).toBe(defaultLook);

        const portals = [...document.body.children].filter((node): node is HTMLElement =>
          node instanceof HTMLElement && node !== host && !priorBodyChildren.has(node));
        const readers = linkReaders([host, ...portals]);
        const measured = new Map<Case, Awaited<ReturnType<typeof isolate>>>();
        for (const entry of relevant) {
          const candidates = plans(readers(entry.knob.var!).filter((rule) => rule.property === entry.property), host, portals, entry.state);
          measured.set(entry, await isolate(entry, candidates, override));
        }

        render('classic');
        await frame();
        await openOverlay(relevant, host);
        expect(switchNode().hasAttribute(presetSwitch.attribute)).toBe(false);
        for (const [entry, observations] of measured) {
          const clue = `${entry.knob.id} · ${scheme}/${entry.state} · ${entry.property}`;
          let matched = 0;
          for (const { probe, got, identity } of observations) {
            const node = probe.node.isConnected ? probe.node
              : document.querySelectorAll<HTMLElement>(probe.selector)[probe.index];
            if (!node || !visible(node) || targetIdentity(node) !== identity || !await setState(node, entry.state)) continue;
            const classic = readPaint(probe, node);
            if (!classic) continue;
            matched++;
            expect.soft(got, clue).toEqual(classic);
          }
          expect.soft(matched, `${clue} has an active reader in both presets`).toBeGreaterThan(0);
        }
      }
    }
  } finally {
    flushSync(() => root.unmount());
    host.remove();
    overlay.remove();
    motion.remove();
    deviceService.clientWidth = oldClientWidth;
    document.documentElement.style.colorScheme = oldColorScheme;
    if (oldScheme === null) document.documentElement.removeAttribute('data-color-scheme');
    else document.documentElement.setAttribute('data-color-scheme', oldScheme);
  }
});
