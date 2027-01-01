import { Button } from 'react-aria-components';

import { setBlackHole, useBlackHoleOn } from '../model/hole-state';

import styles from './black-hole-switch.module.css';

/** 푸터의 블랙홀 켜고 끄기. 꺼져 있을 때 블랙홀을 부르는 유일한 자리입니다. */
export function BlackHoleSwitch() {
  const on = useBlackHoleOn();
  return (
    <Button
      className={styles.switchLink}
      aria-pressed={on}
      onPress={() => setBlackHole(!on, { remember: true })}
    >
      블랙홀 {on ? '끄기' : '켜기'}
    </Button>
  );
}
