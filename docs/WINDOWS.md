# Windows 개발 환경

- **DB:** Docker Desktop(`winget install Docker.DockerDesktop`, WSL2)을 설치·실행한 뒤 `pnpm db:up` → `pnpm db:migrate`.
- **줄바꿈:** `.gitattributes`가 LF로 고정한다. 이 설정 전에 받은 체크아웃은 `git rm --cached -r . && git reset --hard`로 한 번 정규화한다(커밋 안 한 변경이 없을 때만).
- **스크립트:** `jq`, `lsof`처럼 Git Bash에 없는 도구를 훅·스킬에서 쓰지 않는다. Node로 작성한다(D90).

## Playwright MCP (`/ui-check`용)

설정은 `.mcp.json`에 있다. 처음엔 승인 대기(`claude mcp list`에 "Pending approval")다.

- **터미널 Claude Code:** `claude`에서 승인하거나 `claude mcp add playwright -s local -- npx -y @playwright/mcp@0.0.88`로 등록한 뒤 새로 시작한다.
- **T3 Code:** Claude Code 설정 대신 T3의 프로젝트 MCP 설정에 같은 명령을 등록해야 에이전트가 받는다.
