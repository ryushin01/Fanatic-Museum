/** 원본(aintronerd.com)의 헤더 모양: 로고·이름, 가운데 문구, 오른쪽 상태 표시 */
export function AdminHeader() {
  return (
    <header className="mission-header">
      <a className="mission-brand" href="/admin" title="Fanatic Museum 백오피스 첫 화면">
        <svg className="brand-mark" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <path d="M8 12H92V88H8Z M20 24V76H80V24Z M34 58L45 42L54 53L62 44L72 58Z" />
        </svg>
        <b>FANATIC</b> MUSEUM<span>BACKOFFICE</span>
      </a>
      <p className="mission-tagline">
        Backoffice for the <em>Subculture Archive</em>
      </p>
      <div className="mission-indicator">
        <i /> SYSTEM / <span>DEMO</span>
      </div>
    </header>
  );
}
