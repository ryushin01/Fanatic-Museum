#!/usr/bin/env node
/**
 * README용 화면을 docs/images/에 JPG로 찍습니다.
 * 저작권 이미지가 나오지 않도록 public/media 없이 빌드한 결과(pnpm preview)를 찍어야 합니다.
 * 사용:
 *   1. pnpm build:all
 *   2. 다른 터미널에서 pnpm preview (http://localhost:4173, 다른 주소면 BASE_URL로 알려 줌)
 *   3. node scripts/screenshots.mjs [--only 이름,이름]
 * 미리보기 서버가 뜰 때까지 60초까지 기다립니다. 바뀐 화면만 다시 찍으려면 --only works-filter처럼 이름을 줍니다.
 */
import { chromium } from '@playwright/test';

const base = process.env.BASE_URL ?? 'http://localhost:4173';
const shots = [
  { name: 'home', path: '/', width: 1440, height: 900 },
  { name: 'home-index', path: '/', width: 1440, height: 900, scrollTo: '#home-works' },
  { name: 'work', path: '/works/cyber-formula', width: 1440, height: 900 },
  { name: 'works-filter', path: '/works?c=comic', width: 1440, height: 900 },
  { name: 'timeline', path: '/timeline', width: 1440, height: 900 },
  { name: 'authors', path: '/authors', width: 1440, height: 900 },
  // 전시관: 구역 머리(가는 선과 '전시관' 이름표)가 화면 위쪽 이 비율 높이에 오게
  { name: 'home-halls', path: '/', width: 1440, height: 900, hall: '전시관', at: 0.06 },
  { name: 'mobile-home', path: '/', width: 390, height: 844 },
  { name: 'mobile-halls', path: '/', width: 390, height: 844, hall: '전시관', at: 0.06 },
  { name: 'mobile-work', path: '/works/the-breaker', width: 390, height: 844 },
  { name: 'mobile-dark', path: '/authors/lee-young-do', width: 390, height: 844, dark: true },
  {
    name: 'storybook',
    path: '/storybook/index.html?path=/story/pages-work-workgallery--with-images',
    width: 1440,
    height: 900,
    wait: 3000,
  },
  // 홈에서 스스로 켜진 블랙홀(첫 등장이 끝나고 제목 옆에서 쉴 때)
  { name: 'black-hole', path: '/', width: 1440, height: 900, hole: true },
  // 블랙홀 인트로: 이름표(분류 이름)가 보일 때
  { name: 'intro', path: '/intro', width: 1440, height: 900, blackhole: true },
  { name: 'mobile-intro', path: '/intro', width: 390, height: 844, blackhole: true },
  // 백오피스 데모(/admin): 인트로 로딩 → 데모 입장 → 대시보드 → 전시 콘텐츠 편집
  { name: 'admin-intro', path: '/admin', width: 1440, height: 900, admin: 'intro' },
  { name: 'admin-gate', path: '/admin', width: 1440, height: 900, admin: 'gate' },
  { name: 'admin-dashboard', path: '/admin', width: 1440, height: 900, admin: 'dashboard' },
  { name: 'admin-work', path: '/admin/works/fate', width: 1440, height: 900, admin: 'work' },
];

const onlyIndex = process.argv.indexOf('--only');
const only = onlyIndex >= 0 ? (process.argv[onlyIndex + 1] ?? '').split(',').filter(Boolean) : null;
// 이름을 잘못 쓰면 그 화면이 옛것으로 남으므로, 모르는 이름이 있으면 찍기 전에 멈춥니다.
const unknown = (only ?? []).filter((name) => !shots.some((shot) => shot.name === name));
if (only && (only.length === 0 || unknown.length > 0)) {
  console.error(
    `모르는 화면 이름: ${unknown.join(', ') || '(없음)'}\n쓸 수 있는 이름: ${shots.map((s) => s.name).join(', ')}`,
  );
  process.exit(1);
}

// 미리보기 서버가 뜰 때까지 기다립니다(실제 시간으로 60초까지, 느린 응답도 그 안에서 끊음).
const deadline = Date.now() + 60_000;
while (true) {
  const left = deadline - Date.now();
  const ready =
    left > 0 &&
    (await fetch(base, { signal: AbortSignal.timeout(left) }).then(
      (response) => response.ok,
      () => false,
    ));
  if (ready) break;
  if (Date.now() >= deadline) {
    console.error(`미리보기 서버(${base})에 연결하지 못했습니다. pnpm preview를 먼저 띄워 주세요.`);
    process.exit(1);
  }
  await new Promise((resolve) => setTimeout(resolve, Math.min(1000, deadline - Date.now())));
}

/**
 * 백오피스 화면을 찍습니다. 대시보드는 WebGL 장면이 계속 그려져 '네트워크가 조용해질 때'를 기다리면
 * 부하가 클 때 제한 시간을 넘기므로, 문서만 읽고 화면마다 준비된 조건을 넉넉한 제한(2분)으로 기다립니다.
 */
async function shootAdmin(page, shot) {
  const timeout = 120_000;
  // 인트로를 이미 본 것으로, 대시보드·편집 화면은 데모에 들어간 것으로 표시합니다(화면이 쓰는 sessionStorage 키).
  await page.addInitScript((kind) => {
    if (kind !== 'intro') sessionStorage.setItem('fm-admin-intro-seen', '1');
    if (kind === 'dashboard' || kind === 'work') sessionStorage.setItem('fm-admin-demo', '1');
  }, shot.admin);
  await page.goto(base + shot.path, { waitUntil: 'domcontentloaded', timeout });
  if (shot.admin === 'intro') {
    // 인트로는 몇 초 뒤 스스로 닫히므로, 한가운데 버튼과 안내 문구가 보이는 즉시 찍습니다.
    await page
      .getByRole('button', { name: '인트로 건너뛰고 아래로 스크롤' })
      .waitFor({ state: 'visible', timeout });
    await page.getByText('travel arrangements in progress').waitFor({ state: 'visible', timeout });
  }
  if (shot.admin === 'gate') {
    await page.getByRole('heading', { level: 1, name: '백오피스 데모' }).waitFor({ timeout });
  }
  if (shot.admin === 'dashboard') {
    // 부팅(01 BOOT)이 끝나고 스캔 단계(머리글 'SYSTEM / SCAN')에 들어가 점 구름이 그려졌을 때 찍습니다.
    await page.locator('.mission-core canvas').first().waitFor({ state: 'visible', timeout });
    await page.getByText(/SYSTEM\s*\/\s*SCAN/).waitFor({ state: 'visible', timeout });
    // 점 구름이 몇 프레임 그려질 시간입니다(헤드리스 WebGL은 느려 스캔이 얼마나 나아갔는지는 실행마다 다릅니다).
    await page.waitForTimeout(3000);
  }
  if (shot.admin === 'work') {
    await page.getByRole('heading', { level: 1 }).waitFor({ timeout });
    await page.getByRole('textbox', { name: /제목/ }).waitFor({ timeout });
  }
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `docs/images/${shot.name}.jpg`, type: 'jpeg', quality: 82 });
}

/** 블랙홀 인트로를 찍습니다. 스스로 계속 그리므로 이름표가 나타나는 때(시작 뒤 8초쯤)를 기다립니다. */
async function shootIntro(page, shot) {
  await page.goto(base + shot.path, { waitUntil: 'domcontentloaded' });
  await page.locator('#pins.on').waitFor({ state: 'attached', timeout: 60_000 });
  // 이름표가 0.4초에 걸쳐 나타나고, 그동안 화질이 올라갈 시간입니다.
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `docs/images/${shot.name}.jpg`, type: 'jpeg', quality: 82 });
}

// 블랙홀 인트로는 그래픽 카드로 그려야 제때 나옵니다(macOS는 Metal).
/** 블랙홀이 스스로 켜져 첫 등장을 마칠 때까지 기다렸다 찍습니다. */
async function shootHole(page, shot) {
  await page.goto(base + shot.path, { waitUntil: 'networkidle' });
  await page.locator('canvas[data-black-hole="stage"]').waitFor({ timeout: 30_000 });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `docs/images/${shot.name}.jpg`, type: 'jpeg', quality: 82 });
}

const browser = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : [],
});
for (const shot of shots.filter((s) => !only || only.includes(s.name))) {
  const page = await browser.newPage({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: shot.width < 500 ? 2 : 1,
    colorScheme: shot.dark ? 'dark' : 'light',
  });
  const special = shot.admin
    ? shootAdmin
    : shot.blackhole
      ? shootIntro
      : shot.hole
        ? shootHole
        : null;
  if (special) {
    await special(page, shot);
    await page.close();
    console.log(shot.name);
    continue;
  }
  // 다른 화면은 블랙홀이 스스로 켜지지 않게 끈 것으로 해 둡니다.
  await page.addInitScript(() => localStorage.setItem('fm-black-hole', 'off'));
  await page.goto(base + shot.path, { waitUntil: 'networkidle' });
  // 앱 화면은 통파일 글꼴(클래식체)을 다 받아 로딩 화면이 걷힐 때까지 기다립니다(Storybook은 앱 화면이 아니라 건너뜀).
  // 받지 못한 채(8초 제한으로) 열려 글꼴 정의가 꺼졌으면 기존 화면을 덮어쓰지 않고 멈춥니다.
  if (!shot.path.startsWith('/storybook/')) {
    await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ready', null, {
      timeout: 30_000,
    });
    const loaded = await page.evaluate(
      () =>
        document.getElementById('font-faces')?.disabled === false &&
        ['500'].every((weight) =>
          [...document.fonts].some(
            (face) =>
              face.family.includes('Museum Classic') &&
              face.weight === weight &&
              face.status === 'loaded',
          ),
        ),
    );
    if (!loaded) {
      await browser.close();
      throw new Error('클래식체를 받지 못해 화면을 바꾸지 않았습니다.');
    }
  }
  if (shot.hall) {
    await page.evaluate(
      ([name, at]) => {
        // 전시관 이름(영문 이름이 뒤에 붙음)이 가장 크게 쓰인 요소(큰 제목)를 찾습니다.
        const heading = [...document.querySelectorAll('body *')]
          .filter((el) => el.textContent?.replace(/\s/g, '').startsWith(name))
          .sort(
            (a, b) =>
              parseFloat(getComputedStyle(b).fontSize) - parseFloat(getComputedStyle(a).fontSize),
          )[0];
        if (!heading) throw new Error(`${name} 전시관을 찾지 못했습니다.`);
        window.scrollTo(
          0,
          heading.getBoundingClientRect().top + window.scrollY - window.innerHeight * at,
        );
      },
      [shot.hall, shot.at],
    );
    await page.waitForTimeout(1500);
  }
  if (shot.scrollTo) await page.locator(shot.scrollTo).scrollIntoViewIfNeeded();
  if (shot.wait) await page.waitForTimeout(shot.wait);
  await page.screenshot({ path: `docs/images/${shot.name}.jpg`, type: 'jpeg', quality: 82 });
  await page.close();
  console.log(shot.name);
}
await browser.close();
