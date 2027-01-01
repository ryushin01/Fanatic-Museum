import { useEffect, useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { useLocation } from 'react-router';

import { prefersReducedMotion, useHydrated } from '@/shared/lib';

import type { Engine, EngineParts } from '../lib/engine';
import { scaleForViewport, scaleToMass } from '../model/motion';
import { readChoice, startsOn, writeChoice } from '../model/preference';

import styles from './black-hole.module.css';

type Parts = EngineParts & { defs: SVGSVGElement };

/** 참조가 모두 채워졌는지 확인해 타입을 좁힙니다. */
function isComplete(parts: { [K in keyof Parts]: Parts[K] | null }): parts is Parts {
  return Object.values(parts).every((part) => part !== null);
}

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
 * 블랙홀 화면 요소: 끌어 옮기면 둘레의 글자와 그림이 빛의 길을 따라 굽어 보입니다(레퍼런스 "Event Horizon").
 * 실제 화면에 필터를 거는 방식이라 글자 선택·링크·키보드·화면 읽기는 그대로 됩니다.
 * 홈에서는 처음부터 보이고, 다른 화면에서는 아래 가운데의 단추로 부릅니다. 끄면 기억합니다.
 * 그리는 코드는 처음 켤 때만 받습니다.
 */
export function BlackHole() {
  const { pathname } = useLocation();
  const hydrated = useHydrated();
  // 이번 방문에서 단추로 고른 값. 없으면 저장된 값과 화면(홈인지)으로 정합니다.
  const [choice, setChoice] = useState<boolean | null>(null);
  // 질량 눈금(0~100). 손대기 전에는 화면 크기에 맞춘 값입니다.
  const [mass, setMass] = useState<number | null>(null);
  const [sound, setSound] = useState(false);
  const home = pathname === '/';
  const on =
    hydrated &&
    (choice ?? startsOn({ stored: readChoice(), reduced: prefersReducedMotion(), home }));

  const host = useRef<HTMLDivElement>(null);
  const defs = useRef<SVGSVGElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const multiply = useRef<HTMLCanvasElement>(null);
  const add = useRef<HTMLCanvasElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const hint = useRef<HTMLSpanElement>(null);
  const engine = useRef<Promise<Engine | null> | null>(null);
  // 문서를 연 뒤 처음 켜질 때 홈이면 오른쪽 밖에서 쓸려 들어옵니다.
  const first = useRef(true);

  useEffect(() => {
    // 한 번도 켠 적이 없으면 코드를 받지 않습니다.
    if (!on && !engine.current) return;
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      engine.current ??= import('../lib/load').then(({ loadEngine }) => {
        const parts = {
          host: host.current,
          defs: defs.current,
          shade: shade.current,
          multiply: multiply.current,
          add: add.current,
          handle: handle.current,
          hint: hint.current,
        };
        // 요소가 하나라도 없으면(화면을 떠난 뒤) 만들지 않습니다.
        if (!isComplete(parts)) return null;
        return loadEngine(parts, {
          reduced: prefersReducedMotion(),
          roots: () => Array.from(document.body.children),
          anchor: () => document.querySelector('main h1'),
        });
      });
      void engine.current.then((e) => {
        if (cancelled || !e) return;
        e.setOn(on, first.current && home && choice === null);
        if (on) first.current = false;
      });
    };
    // 스스로 켜지는 경우(홈)는 첫 화면이 다 그려진 뒤 한가할 때 시작합니다. 단추로 켰으면 바로 시작합니다.
    if (choice !== null || engine.current) {
      run();
      return () => {
        cancelled = true;
      };
    }
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(run, { timeout: 1500 })
      : window.setTimeout(run, 300);
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
    // home·choice가 바뀌어 다시 돌아도, 켜짐 상태가 같으면 setOn은 아무 일도 하지 않습니다.
  }, [on, home, choice]);

  // 화면이 바뀌면 새 화면의 제목 옆으로 자리를 다시 잡습니다.
  useEffect(() => {
    void engine.current?.then((e) => e?.relocate());
  }, [pathname]);

  useEffect(
    () => () => {
      void engine.current?.then((e) => e?.destroy());
      window.EHSound?.disable();
    },
    [],
  );

  const shownMass =
    mass ?? (hydrated ? scaleToMass(scaleForViewport(window.innerWidth, window.innerHeight)) : 46);

  function toggleSound() {
    const next = !sound;
    setSound(next);
    if (!next) {
      window.EHSound?.disable();
      return;
    }
    // 받은 뒤 바로 켭니다. 못 받으면 꺼진 것으로 되돌립니다.
    loadSound()
      .then(() => {
        window.EHSound?.enable();
        void engine.current?.then((e) => e?.setSound(window.EHSound ?? null));
      })
      .catch(() => setSound(false));
  }

  return (
    <>
      <div ref={host} className={styles.host} data-black-hole="" data-on="off">
        <svg ref={defs} className={styles.defs} aria-hidden="true" focusable="false" />
        <div ref={shade} className={styles.shade} />
        <canvas ref={multiply} className={styles.multiply} aria-hidden="true" />
        <canvas ref={add} className={styles.add} aria-hidden="true" />
        <button
          ref={handle}
          type="button"
          className={styles.handle}
          aria-label="블랙홀. 끌거나 화살표 키로 옮깁니다"
          aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        />
        <span ref={hint} className={styles.hint} aria-hidden="true">
          끌어 보세요
        </span>
      </div>
      <div className={styles.dock} data-black-hole="" role="group" aria-label="블랙홀 조절">
        <Button
          className={styles.toggle}
          aria-pressed={on}
          onPress={() => {
            setChoice(!on);
            writeChoice(!on);
          }}
        >
          <span>블랙홀</span>
          <span className={styles.switch} aria-hidden="true" />
        </Button>
        {/* 질량과 소리는 블랙홀이 켜져 있을 때만 보입니다(레퍼런스 dock의 Mass·Sound). */}
        {on && (
          <>
            <span className={styles.sep} aria-hidden="true" />
            <label className={styles.mass}>
              <span>질량</span>
              <i aria-hidden="true" />
              <input
                type="range"
                min={0}
                max={100}
                value={shownMass}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setMass(value);
                  void engine.current?.then((e) => e?.setMass(value));
                }}
              />
              <i aria-hidden="true" />
            </label>
            <span className={styles.sep} aria-hidden="true" />
            <Button className={styles.toggle} aria-pressed={sound} onPress={toggleSound}>
              <span>소리</span>
              <span className={styles.switch} aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
    </>
  );
}
