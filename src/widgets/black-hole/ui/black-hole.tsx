import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

import { prefersReducedMotion } from '@/shared/lib';

import type { Engine, EngineOptions } from '../lib/engine';
import { setBlackHole, useBlackHoleOn } from '../model/hole-state';
import { DEFAULT_MASS } from '../model/motion';
import { readChoice, startsOn } from '../model/preference';
import { canRun } from '../model/support';

import { BlackHoleNotice } from './black-hole-notice';
import styles from './black-hole.module.css';

/** 레퍼런스의 소리 스크립트. 소리를 처음 켤 때만 받습니다. */
const SOUND_SRC = '/blackhole-ref/sound.js';

function loadSound(): Promise<void> {
  if (window.EHSound) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SOUND_SRC;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('소리 스크립트를 받지 못했습니다'));
    document.head.append(script);
  });
}

/**
 * 블랙홀 화면 요소(레퍼런스 "Event Horizon"). 켜면 사이트 전체가 캔버스 안으로 들어가, 실제 화면이 빛의 길을 따라 굽습니다.
 * 글자 선택·링크·키보드·화면 읽기는 그대로 됩니다. 끄면 사이트는 원래 자리로 돌아와 아무것도 남지 않습니다.
 * 그리는 기능(HTML-in-Canvas)이 없는 브라우저에서 켜면 안내와 영상만 작은 창으로 보입니다.
 */
export function BlackHole() {
  const on = useBlackHoleOn();
  const { pathname } = useLocation();
  // 끈 뒤에도 블랙홀이 다 사라질 때까지는 단추 줄을 둡니다.
  const [present, setPresent] = useState(false);
  const [mass, setMass] = useState(DEFAULT_MASS);
  const [hungry, setHungry] = useState(false);
  const [eaten, setEaten] = useState(false);
  const [sound, setSound] = useState(false);
  const engine = useRef<Promise<Engine | null> | null>(null);
  // 다 준비된 본체. 화면을 옮길 때처럼 바로 불러야 하는 일에 씁니다.
  const ready = useRef<Engine | null>(null);
  const hint = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const dock = useRef<HTMLElement>(null);
  // 스스로 켜졌는지(그래픽 카드가 없으면 조용히 그만둠)
  const automatic = useRef(false);

  // 홈에서는 스스로 켜지고, 사용자가 고르지 않았으면 홈을 떠날 때 꺼집니다.
  const home = pathname === '/';
  useEffect(() => {
    if (!home && automatic.current) {
      automatic.current = false;
      setBlackHole(false, { remember: false });
      return;
    }
    const decide = () => {
      const stored = readChoice();
      if (!startsOn({ stored, reduced: prefersReducedMotion(), home }) || !canRun()) return;
      // 켠 것을 기억하고 있으면 사용자가 고른 것이라, 다른 화면에서도 그대로 둡니다.
      automatic.current = stored === null;
      setBlackHole(true, { remember: false });
    };
    // 첫 화면이 다 그려진 뒤 한가할 때 정합니다. 이 기능이 있는 브라우저에는 requestIdleCallback도 있습니다.
    if (!window.requestIdleCallback) return;
    const idle = window.requestIdleCallback(decide, { timeout: 1500 });
    return () => window.cancelIdleCallback(idle);
  }, [home]);

  useEffect(() => {
    if (!on) {
      void engine.current?.then((e) => e?.setOn(false));
      return;
    }
    if (!canRun()) return;
    let cancelled = false;
    const options: EngineOptions = {
      reduced: prefersReducedMotion(),
      labStyles: styles,
      gentle: automatic.current,
      onEaten: setEaten,
      onHungry: setHungry,
      onGone() {
        // 단추 줄이 사라지며 초점을 잃으면 본문으로 보냅니다.
        if (dock.current?.contains(document.activeElement)) {
          document.getElementById('main')?.focus({ preventScroll: true });
        }
        setPresent(false);
      },
      onLost: () => setBlackHole(false, { remember: false }),
    };
    engine.current ??= import('../lib/load').then(({ loadEngine }) => {
      const slot = document.querySelector<HTMLElement>('[data-site-slot]');
      const site = document.querySelector<HTMLElement>('[data-site]');
      if (!slot || !site || !hint.current || !handle.current) return null;
      return loadEngine({ slot, site, hint: hint.current, handle: handle.current }, options);
    });
    void engine.current.then((e) => {
      if (cancelled) return;
      if (!e) {
        engine.current = null;
        setBlackHole(false, { remember: false });
        return;
      }
      ready.current = e;
      setPresent(true);
      e.setOn(true);
    });
    return () => {
      cancelled = true;
    };
  }, [on]);

  // 라우터가 스크롤을 되살리기 전에 새 화면을 꾸며 둬야 높이가 맞습니다(서버에서는 본체가 없어 아무 일도 없음).
  useLayoutEffect(() => {
    ready.current?.relocate();
  }, [pathname]);

  useEffect(
    () => () => {
      void engine.current?.then((e) => e?.destroy());
      window.EHSound?.disable();
    },
    [],
  );

  const call = (run: (e: Engine) => void) => void engine.current?.then((e) => e && run(e));

  function toggleSound(next: boolean) {
    setSound(next);
    if (!next) {
      window.EHSound?.disable();
      return;
    }
    // 못 받으면 꺼진 것으로 되돌립니다.
    loadSound()
      .then(() => window.EHSound?.enable())
      .catch(() => setSound(false));
  }

  if (on && !canRun()) {
    return <BlackHoleNotice onClose={() => setBlackHole(false, { remember: true })} />;
  }

  return (
    <div data-black-hole="controls" hidden={!present}>
      <div ref={hint} className={styles.hint} aria-hidden="true">
        끌어 보세요
      </div>
      <button
        ref={handle}
        type="button"
        className={styles.handle}
        aria-label="블랙홀 옮기기, 화살표 키"
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
      />
      <section ref={dock} className={styles.dock} aria-label="블랙홀 조절">
        <Switch
          label="중력"
          title="블랙홀을 켜고 끕니다"
          checked={on}
          onChange={(next) => setBlackHole(next, { remember: true })}
        />
        <span className={styles.sep} />
        <label className={styles.mass} title="블랙홀이 얼마나 무거운지 정합니다">
          질량 <i />
          <input
            type="range"
            min={0}
            max={100}
            value={mass}
            onChange={(event) => {
              const next = Number(event.target.value);
              setMass(next);
              call((e) => e.setMass(next));
            }}
          />
          <i />
        </label>
        <span className={styles.sep} />
        <Switch
          label="배고픔"
          title="닿는 것을 삼킵니다"
          ember
          checked={hungry}
          onChange={(next) => {
            setHungry(next);
            // 꺼진 블랙홀의 배고픔을 켜면 블랙홀도 켭니다(레퍼런스와 같음).
            if (next && !on) setBlackHole(true, { remember: true });
            call((e) => e.setHungry(next));
          }}
        />
        <button
          type="button"
          className={styles.back}
          title="삼킨 것을 모두 돌려놓습니다"
          disabled={!eaten}
          onClick={() => call((e) => e.giveBack())}
        >
          전시실 되돌리기
        </button>
        <span className={styles.sep} />
        <Switch label="소리" title="소리를 켜고 끕니다" checked={sound} onChange={toggleSound} />
      </section>
    </div>
  );
}

interface SwitchProps {
  label: string;
  title: string;
  checked: boolean;
  /** 켜졌을 때 주황으로(배고픔) */
  ember?: boolean;
  onChange(next: boolean): void;
}

function Switch({ label, title, checked, ember, onChange }: SwitchProps) {
  return (
    <label title={title}>
      {label}
      <span className={styles.sw}>
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          data-ember={ember}
          onChange={(event) => onChange(event.target.checked)}
        />
        <b />
      </span>
    </label>
  );
}
