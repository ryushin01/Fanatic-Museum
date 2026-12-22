/**
 * 변환에 쓸 수 있는 항목만 남깁니다.
 * 원본을 백업으로 옮겨 보관함에 없더라도, 예전에 만든 변환본이 남아 있으면 그대로 씁니다.
 * (원본이 없다고 빼 버리면 media:build를 돌릴 때마다 로컬 화면의 이미지가 사라집니다.)
 *
 * @param entries manifest.jsonl 항목({ key, file })
 * @param files   보관함 <slug>/ 폴더에 지금 있는 파일 이름
 * @param kept    변환본이 남아 있는 이미지(키 → 지난 목록의 항목)
 */
export function availableEntries(entries, files, kept) {
  return entries.filter((entry) => files.has(entry.file) || kept.has(entry.key));
}
