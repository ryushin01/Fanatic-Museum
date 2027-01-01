import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('works', 'routes/works.tsx'),
  route('works/:slug', 'routes/work.tsx'),
  route('categories/:slug', 'routes/category.tsx'),
  route('authors', 'routes/authors.tsx'),
  route('authors/:slug', 'routes/author.tsx'),
  route('timeline', 'routes/timeline.tsx'),
  route('about', 'routes/about.tsx'),
  // 인트로(첫 진입 연출). 건너뛰면 /로 가고, 검색에 싣지 않습니다.
  route('intro', 'routes/intro.tsx'),
  // 예전 인트로(타이틀 연출). 푸터의 "예전 인트로 보기"로 엽니다.
  route('intro/classic', 'routes/intro-classic.tsx'),
  // 백오피스 데모(공개 전시실과 별개 화면, 검색에 싣지 않음)
  route('admin', 'routes/admin.tsx'),
  route('admin/works', 'routes/admin-works.tsx'),
  route('admin/works/:slug', 'routes/admin-work.tsx'),
  route('admin/stats', 'routes/admin-stats.tsx'),
  // 정적 JSON API(openapi/archive.yaml)
  route('api/works.json', 'routes/api.works.ts'),
  route('api/works/:file', 'routes/api.work.ts'),
  route('api/categories.json', 'routes/api.categories.ts'),
  route('api/authors.json', 'routes/api.authors.ts'),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
