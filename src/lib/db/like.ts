/** LIKE 패턴에서 \ · % · _를 글자 그대로 찾도록 이스케이프한다(PostgreSQL 기본 ESCAPE '\'). */
export function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
