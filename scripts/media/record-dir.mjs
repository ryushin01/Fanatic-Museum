/**
 * 받은 목록과 진행·실행 기록을 두는 폴더.
 * 그림 폴더(보관함)를 통째로 옮겨도 함께 나가지 않도록 그 밖에 둡니다.
 * ~/Library/Application Support는 macOS가 백그라운드 작업의 접근을 막는 곳(문서·데스크톱·다운로드)이 아닙니다.
 * 위치를 바꾸면 launch-agent.sh의 RECORD도 함께 바꿉니다.
 */
import { homedir } from 'node:os';
import { join } from 'node:path';

export const RECORD_DIR =
  process.env.FANATIC_RECORD_DIR ??
  join(homedir(), 'Library', 'Application Support', 'Downloaders', 'fanatic-museum');
