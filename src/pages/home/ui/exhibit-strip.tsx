import * as m from 'motion/react-m';
import { useId } from 'react';
import { Link } from 'react-router';

import { categoryNames } from '@/entities/category';
import { WorkCover } from '@/entities/work';
import type { Work } from '@/shared/api';
import { padNumber } from '@/shared/lib';
import { MotionFeatures } from '@/shared/motion';
import { StepButtons } from '@/shared/ui';

import { useStripDrag } from './use-strip-drag';

import styles from './exhibit-strip.module.css';

export interface ExhibitStripProps {
  title: string;
  description?: string;
  works: readonly Work[];
}

/**
 * 소장품 표지를 가로로 늘어놓은 전시 띠.
 * 손가락·마우스로 끌어 넘기면 관성으로 가까운 표지에 붙고(Motion drag), 버튼·트랙패드·Tab으로도 넘깁니다.
 */
export function ExhibitStrip(props: ExhibitStripProps) {
  return (
    <MotionFeatures>
      <Strip {...props} />
    </MotionFeatures>
  );
}

function Strip({ title, description, works }: ExhibitStripProps) {
  const headingId = useId();
  // 이전·다음 버튼이 조작하는 목록을 가리키는 id(aria-controls)입니다.
  const listId = useId();
  // 끌기·스냅·현재 칸 번호를 한곳에서 다루는 훅입니다.
  const { trackRef, index, goTo, dragProps, viewportProps } = useStripDrag<HTMLOListElement>(
    works.length,
  );

  return (
    <section className={styles.strip} aria-labelledby={headingId}>
      <div className={`rule-head ${styles.head}`}>
        <div className={styles.titleGroup}>
          <h2 id={headingId} className="label">
            {title}
          </h2>
          {description && <p className={`label ${styles.description}`}>{description}</p>}
        </div>
        <StepButtons
          index={index}
          count={works.length}
          onChange={goTo}
          controls={listId}
          className={styles.controls}
          buttonClassName={styles.step}
        >
          {/* 시각용 진행 표시입니다. 위치 안내는 버튼 쪽에서 읽어 주므로 숨깁니다. */}
          <p className={`label num ${styles.counter}`} aria-hidden="true">
            {padNumber(index + 1, 2)} <span>{'\\'}</span> {padNumber(works.length, 2)}
          </p>
        </StepButtons>
      </div>
      <div className={styles.viewport} {...viewportProps}>
        <m.ol id={listId} ref={trackRef} className={styles.track} {...dragProps}>
          {works.map((work, i) => (
            <li key={work.slug}>
              <Link to={`/works/${work.slug}`} className={styles.link} prefetch="intent">
                {/* 앞의 두 장만 즉시 불러(priority) 첫 화면 속도를 지킵니다. */}
                <div className={styles.coverWrap}>
                  <WorkCover
                    number={work.number}
                    title={work.title}
                    accent={work.accent}
                    image={work.images[0]}
                    ratio="868 / 461"
                    sizes="(min-width: 768px) 50vw, 88vw"
                    priority={i < 2}
                    alt=""
                  />
                </div>
                <span className={styles.meta}>
                  <span className={styles.metaLines}>
                    <span className={styles.name}>{work.title}</span>
                    <span className="label">
                      {categoryNames(work.categories)}
                      {work.firstReleased ? ` · ${work.firstReleased}` : ''}
                    </span>
                  </span>
                  {/* 번호는 장식이고, 읽을 정보는 제목·분류에 있습니다. */}
                  <span className={`label ${styles.num}`} aria-hidden="true">
                    {padNumber(work.number)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </m.ol>
      </div>
    </section>
  );
}
