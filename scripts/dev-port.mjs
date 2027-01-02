// 포트를 쓰는 프로세스를 확인하거나 끈다. Windows에는 lsof가 없어 netstat·taskkill을 쓴다.
// 사용법: node scripts/dev-port.mjs <check|stop> <포트>
import { execFileSync, spawnSync } from "node:child_process";

const [action, port] = process.argv.slice(2);
if (!["check", "stop"].includes(action) || !/^\d+$/.test(port ?? "")) {
  console.error("사용법: node scripts/dev-port.mjs <check|stop> <포트>");
  process.exit(2);
}

const isWindows = process.platform === "win32";

function listeningPids() {
  if (!isWindows) {
    const { stdout, error } = spawnSync(
      "lsof",
      ["-ti", `tcp:${port}`, "-sTCP:LISTEN"],
      { encoding: "utf8" },
    );
    if (error) throw error;
    return stdout.split("\n").filter(Boolean);
  }
  const rows = execFileSync("netstat", ["-ano"], { encoding: "latin1" })
    .split("\n")
    .map((line) => line.trim().split(/\s+/));
  // 열: 프로토콜, 로컬 주소, 외부 주소, 상태, PID. 대기 중인 소켓은 외부 포트가 0이다.
  return rows
    .filter(
      ([protocol, local, foreign]) =>
        protocol === "TCP" &&
        local.endsWith(`:${port}`) &&
        foreign.endsWith(":0"),
    )
    .map((row) => row.at(-1));
}

const pids = [...new Set(listeningPids())];

if (action === "check") {
  console.log(
    pids.length > 0 ? `사용 중 (PID ${pids.join(", ")})` : "비어 있음",
  );
  process.exit(pids.length > 0 ? 1 : 0);
}

for (const pid of pids) {
  if (isWindows) execFileSync("taskkill", ["/PID", pid, "/T", "/F"]);
  else process.kill(Number(pid));
}
console.log(pids.length > 0 ? `껐음 (PID ${pids.join(", ")})` : "비어 있음");
