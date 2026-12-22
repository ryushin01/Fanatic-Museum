import { access, link } from 'node:fs/promises';

/**
 * 다른 폴더에 이미 받은 같은 그림을 하드 링크로 연결합니다(용량을 쓰지 않음).
 * - 'linked': 링크를 만들었습니다.
 * - 'duplicate': 받을 자리에 이미 같은 파일이 있습니다.
 * - 'moved': 원본 파일을 보관함 밖으로 옮겼습니다(백업 등). 이미 가진 그림이므로 다시 받지 않습니다.
 * 그 밖의 오류(받을 폴더가 없음, 권한 등)는 그대로 던집니다.
 */
export async function linkExisting(source, target) {
  try {
    await link(source, target);
    return 'linked';
  } catch (error) {
    if (error.code === 'EEXIST') return 'duplicate';
    // ENOENT는 원본이 없을 때와 받을 폴더가 없을 때 모두 나므로, 원본이 정말 없는지 확인합니다.
    if (error.code === 'ENOENT' && !(await exists(source))) return 'moved';
    throw error;
  }
}

const exists = (path) =>
  access(path).then(
    () => true,
    () => false,
  );
