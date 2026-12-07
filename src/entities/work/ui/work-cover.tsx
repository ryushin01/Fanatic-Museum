import type { WorkImage } from '@/shared/api';
import { isLightColor, padNumber, useImageFailures } from '@/shared/lib';

import styles from './work-cover.module.css';

export interface WorkCoverProps {
  number: number;
  title: string;
  accent: string;
  image?: WorkImage;
  /** 가로세로 비율. 기본 4/5 */
  ratio?: string;
  sizes?: string;
  /** 첫 화면에 보이는 이미지면 true */
  priority?: boolean;
  /** 이미지 대체 텍스트. 주변에 제목이 있어 꾸밈용이면 빈 문자열 */
  alt?: string;
}

/**
 * 작품 대표 이미지. 로컬 이미지가 없으면 번호와 제목으로 만든 자리 표시 그래픽을 보여 줍니다.
 * 이미지 목록에는 있지만 파일을 받지 못해도(보관함에서 지움, 네트워크 끊김) 같은 그래픽으로 바꿉니다.
 */
export function WorkCover({
  number,
  title,
  accent,
  image,
  ratio,
  sizes = '(min-width: 768px) 33vw, 80vw',
  priority = false,
  alt,
}: WorkCoverProps) {
  // 불러오지 못한 이미지 주소를 기억해 자리 표시 그래픽으로 바꾸게 합니다.
  const { failed, track } = useImageFailures();
  // 이미지가 없거나 받지 못했으면 undefined로 두어 자리 표시 그래픽을 그립니다.
  const shown = image && !failed.has(image.src) ? image : undefined;
  return (
    <div className={styles.cover} style={ratio ? { '--ratio': ratio } : undefined}>
      {shown ? (
        <img
          {...track(shown.src)}
          className={styles.image}
          src={shown.src}
          srcSet={shown.srcSet}
          sizes={sizes}
          width={shown.width}
          height={shown.height}
          // 호출한 쪽이 alt를 주면(꾸밈용 빈 문자열 포함) 그것을, 아니면 이미지 목록의 설명을 씁니다.
          alt={alt ?? shown.alt}
          // 첫 화면 이미지만 바로 불러오고 나머지는 보일 때 불러옵니다.
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
        />
      ) : (
        // 자리 표시 그래픽은 번호·제목을 이미 다른 곳에서 읽어 주므로 숨깁니다.
        <div className={styles.artFrame} aria-hidden="true">
          <div
            className={`${styles.art} ${isLightColor(accent) ? styles.artLight : ''}`}
            style={{ '--accent': accent }}
          >
            <span className={styles.artNumber}>{padNumber(number)}</span>
            <span className={styles.artTitle}>{title}</span>
          </div>
        </div>
      )}
    </div>
  );
}
