# Sealos 官网自动化博客运营基础架构 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Feishu-backed automated blog operations foundation: initialize the structured Feishu database under `官网运营（禁删）` (`任务列表` + `任务说明书` + `选题与内容管线` + `产品真源与决策` + `运营报告归档`) and implement the local `operations/` execution engine (checklist, check-in, locks, patrol inventory, health check, blog insights/preflight/draft-push/auto-publish, operational skill, and unit tests).

**Architecture:** Approach 1 (direct Feishu SSOT, zero global mirror cache). `operations/scripts/feishu_ops.py` wraps `lark-cli` with strict `ok == true` validation, pagination, stdin JSON, and per-table local `fcntl.flock` serialization. All scheduler scripts (`checklist.py`, `job_done.py`, `fetch_job.py`, `ops_inventory.py`) read/write Feishu directly and store local-only lockfiles, circuit-breaker state (`ops-state.json`), and raw snapshots under gitignored `operations/data/` & `operations/work/`.

**Tech Stack:** Python 3 (stdlib only, zero extra `package.json` deps), `lark-cli` (`--as bot` runtime, `--as user` one-time bot grant), `unittest` test suite, existing `v1` Next.js `/api/blog/drafts` & `/api/blog/insights`.

**Spec:** `docs/superpowers/specs/2026-12-07-feishu-blog-ops-architecture-design.md`

## Global Constraints

- Target branch: `v1`; zero edits to production Next.js website routes (`app/`, `libs/`).
- No silent fallback, stale cache reads, or fabricated metrics: fail-closed with non-zero exit codes whenever Feishu, local secrets, or upstream HTTP endpoints fail.
- Never commit secrets (`BLOG_DRAFT_KEYS`, `BLOG_SYNC_SECRET`, tokens) to Git or Feishu docs; only non-secret Feishu resource IDs live in `operations/config/feishu.json`.
- All `lark-cli` calls verify exit code `0` AND JSON `ok == true`; pass `--format json`; serialize table writes with local table locks; pass Markdown/JSON via stdin (`-`) or argv (never `@/abs/path`).
- Keep `v1` CI green (`pnpm lint:check`, `pnpm typecheck`, `pnpm test:blog`) and exclude `operations` from `.dockerignore` and `operations/data/`, `operations/work/` from `.gitignore`.

## Review Focus

1. **Quoted or malformed `执行时间` in Feishu `任务总表`**: surrounding quotes (`"08:00"`), extra whitespace, or invalid strings (e.g. `每 3 小时`) must strip paired quotes cleanly, ignore invalid tokens without crashing, and surface validation warnings rather than silently dropping a whole shift.
2. **Double-claim race between 10-min `patrol` and desktop shifts**: `job_done.py --start` and topic claiming must acquire non-blocking `fcntl.flock` lock AND re-verify live Feishu state (`未开始` / `briefed`) before writing, failing closed with a clear busy exit code if another process holds the lock or state already changed.
3. **`checklist.py --refresh` safety**: refreshing today must reject any rebuild that would drop an already-started/completed/skipped slot, and refreshing any past date (`date < today`) must fail closed.
4. **`blog_publish.py` four-gate enforcement**: must refuse to flip `tbl9SIEo9TQGTqqB` to `待发布` if `claim-check.md` does not explicitly pass, `08-publish-review.md` does not explicitly pass or is older than 72 hours, `blog_preflight` fails, or the CMS record status is `发布失败` during verification.
5. **Bitable columnar response & pagination edge cases**: `feishu_ops.py` must loop `--offset` while `has_more == true`, handle empty tables (`data: []`) cleanly, and treat `ok != true` or malformed JSON as `FeishuError` without retrying blindly.

---

### Task 1: Core Locking, State Store, and Feishu CLI Wrapper

**Files:**
- Create: `operations/scripts/__init__.py`
- Create: `operations/scripts/locks.py`
- Create: `operations/scripts/feishu_ops.py`
- Create: `operations/config/feishu.json`
- Modify: `.gitignore`
- Modify: `.dockerignore`
- Test: `operations/scripts/tests/test_feishu_ops.py`

**Interfaces:**
- Produces in `locks.py`:
  - `OPS_ROOT: Path`, `DATA_DIR: Path`, `LOCKS_DIR: Path`, `STATE_PATH: Path`
  - `file_lock(name: str, blocking: bool = True)` context manager using `fcntl.flock` (raises `LockBusyError` when `blocking=False` and held)
  - `load_ops_state(path: Path = STATE_PATH) -> dict` & `save_ops_state(state: dict, path: Path = STATE_PATH) -> None` (atomic write via temp file + `os.replace`)
- Produces in `feishu_ops.py`:
  - `FeishuError(RuntimeError)`
  - `load_config(path: Path | None = None) -> dict`
  - `LarkClient(identity: str = "bot", runner=subprocess.run)` with methods:
    - `run(args: list[str], stdin_text: str | None = None) -> dict`
    - `list_records(base_token: str, table_id: str, field_ids: list[str] | None = None) -> list[dict]` (returns normalized `[{"record_id": str, "fields": dict[str, Any]}]`, paginating `--limit 200` + `--offset`)
    - `upsert_record(base_token: str, table_id: str, fields: dict, record_id: str | None = None) -> dict` (acquires `feishu-table-<table_id>` lock)
    - `delete_records(base_token: str, table_id: str, record_ids: list[str]) -> dict` (acquires table lock, passes `--yes`)
    - `list_fields(base_token: str, table_id: str) -> list[dict]`
    - `create_field(base_token: str, table_id: str, field_def: dict) -> dict`
    - `update_field(base_token: str, table_id: str, field_id: str, field_def: dict) -> dict`
    - `list_tables(base_token: str) -> list[dict]`
    - `create_table(base_token: str, name: str, fields: list[dict]) -> dict`
    - `update_table(base_token: str, table_id: str, name: str) -> dict`
    - `list_wiki_children(space_id: str, parent_node_token: str) -> list[dict]`
    - `create_wiki_node(space_id: str, parent_node_token: str, title: str, obj_type: str = "docx") -> dict`
    - `fetch_doc_markdown(doc_token: str) -> str`
    - `overwrite_doc_markdown(doc_token: str, markdown: str) -> dict` (passes `--content -` via stdin)
    - `add_wiki_member(space_id: str, member_type: str, member_id: str, member_role: str = "admin") -> dict`

- [ ] **Step 1: Write failing tests in `operations/scripts/tests/test_feishu_ops.py`**
  Cover: (a) `list_records` columnar decoding & multi-page `--offset` pagination (`has_more: true` then `false`) & empty table; (b) fail-closed `FeishuError` on non-zero exit, `ok: false`, or invalid JSON; (c) `file_lock(..., blocking=False)` raises `LockBusyError` when lock held by another fd; (d) `save_ops_state` / `load_ops_state` round-trip.
- [ ] **Step 2: Run tests to verify failure**
  Run: `python3 -m unittest discover -s operations/scripts/tests -v`
  Expected: FAIL (`ModuleNotFoundError`).
- [ ] **Step 3: Implement `locks.py`, `feishu_ops.py`, initial `operations/config/feishu.json`, and update `.gitignore` / `.dockerignore`**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `python3 -m unittest discover -s operations/scripts/tests -v`
  Expected: PASS.
- [ ] **Step 5: Commit Task 1 + approved design spec & plan**

---

### Task 2: Checklist Generator, Job Check-in, Job Fetcher, and Patrol Inventory

**Files:**
- Create: `operations/scripts/checklist.py`
- Create: `operations/scripts/job_done.py`
- Create: `operations/scripts/fetch_job.py`
- Create: `operations/scripts/health_check.py`
- Create: `operations/scripts/ops_inventory.py`
- Test: `operations/scripts/tests/test_scheduler.py`

**Interfaces:**
- Consumes: `feishu_ops.LarkClient`, `feishu_ops.load_config`, `locks.file_lock`, `locks.load_ops_state`, `locks.save_ops_state`
- Produces:
  - `checklist.py`:
    - `parse_slots(job: dict, day: date) -> tuple[list[str], list[str]]` (returns `(slots, warnings)`; strips paired quotes, validates `HH:MM` / `mon HH:MM` / `D HH:MM`, skips `启用状态 != 启用` and `day < 生效日期` and `continuous`/`event`)
    - `ensure_daily_checklist(client, cfg, day: date, refresh: bool = False) -> dict` (idempotent by `槽位键 = YYYY-MM-DD|<任务ID>|<HH:MM>`; `--refresh` refuses past dates and refuses dropping non-`未开始` rows)
    - `due_slots_for_owner(rows: list[dict], owner: str, now_hhmm: str, lead_min: int = 15) -> list[dict]`
    - CLI: `python3 operations/scripts/checklist.py [--date YYYY-MM-DD] [--owner <trigger>] [--refresh] [--json]`
  - `job_done.py`:
    - `update_slot(client, cfg, job_ref: str, mode: str, note: str, day: date, now_hhmm: str) -> dict` (`mode ∈ {start, done, skip, fail}`; acquires non-blocking slot lock on `start`; re-checks live Feishu status; updates both `每日执行清单` and `任务总表` latest status/time/summary; records consecutive failure count in `ops-state.json`)
    - CLI: `python3 operations/scripts/job_done.py [--start|--skip|--fail] <job_id>[@HH:MM] [note] [--date YYYY-MM-DD]`
  - `fetch_job.py`:
    - CLI: `python3 operations/scripts/fetch_job.py <job_id> [--out <path>]` (looks up `作业书Token` from `任务总表`, prints Markdown or writes to `--out`)
  - `health_check.py`:
    - Checks `https://sealos.cn/blog`, `https://sealos.cn/blog/sitemap.xml`, and Feishu `任务总表` readability; writes `operations/data/health/latest.json` & dated log; exits `0` healthy / `1` unhealthy.
  - `ops_inventory.py`:
    - Strictly read-only; inspects: (1) today's `每日执行清单` overdue (`> 20m` `未开始`) & stuck (`> 超时分钟` or default `90m` `进行中`) & missing-plan rows; (2) `选题与内容管线` status counts; (3) `operations/data/health/latest.json` freshness (`> 60m`); (4) latest `blog-insights` snapshot date; (5) circuit-breaker status in `ops-state.json` (`>= 2` consecutive failures blocks rerun).
    - Exit codes: `0` = no action needed; `10` = actions listed; other = script/API error (never touches heartbeat on non-0/10).

- [ ] **Step 1: Write failing tests in `operations/scripts/tests/test_scheduler.py`**
  Cover: Review Focus #1 (quoted/malformed `执行时间`), #2 (double-claim `LockBusyError` + live status mismatch), #3 (`--refresh` rejects past date and rejects losing non-`未开始` slots), `due_slots_for_owner` 15-min lead window, `continuous`/`event` excluded from daily slots, `ops_inventory` exit codes `0` / `10` / error + overdue >20m + stuck >90m + health >60m + circuit breaker ≥2 failures.
- [ ] **Step 2: Run tests to verify failure**
- [ ] **Step 3: Implement `checklist.py`, `job_done.py`, `fetch_job.py`, `health_check.py`, `ops_inventory.py`**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `python3 -m unittest discover -s operations/scripts/tests -v`
  Expected: PASS.
- [ ] **Step 5: Commit Task 2**

---

### Task 3: Blog Insights, Four-Gate Preflight, Draft Push, and Auto-Publish Verification

**Files:**
- Create: `operations/scripts/blog_insights.py`
- Create: `operations/scripts/blog_preflight.py`
- Create: `operations/scripts/blog_draft_push.py`
- Create: `operations/scripts/blog_publish.py`
- Test: `operations/scripts/tests/test_blog_pipeline.py`

**Interfaces:**
- Consumes: `feishu_ops.LarkClient`, `feishu_ops.load_config`, `locks.file_lock`, local `~/.sealos-blog-preview/prod-blog-secrets.txt` (or env `BLOG_DRAFT_KEYS` — fail-closed if missing, never printed)
- Produces:
  - `blog_insights.py`:
    - `fetch_insights(base_url: str, draft_key: str) -> dict` calling `GET {base_url}/api/blog/insights` with `Authorization: Bearer <key>`, saving snapshot to `operations/data/insights/<YYYY-MM-DD>.json`
  - `blog_preflight.py`:
    - `CANONICAL_CATEGORIES` (exact 10 names from `libs/blog/schema.ts`), `SLUG_RE = ^[a-z0-9]+(?:-[a-z0-9]+)*$`
    - `run_preflight(work_dir: Path, check_links: bool = True, require_publish_review: bool = False, now_utc: datetime | None = None, link_checker=...) -> dict`
    - Validates `meta.json` (`title` ≤120, `description` ≤300, `slug` regex, `category` in 10 canonical names, `date` valid YYYY-MM-DD), `06-draft-final.md` (non-empty, zero `TODO-verify` / `TODO:` markers, no Feishu whiteboard placeholders, all `https://sealos.cn/...` & `/...` internal links HTTP 200), `claim-check.md` (contains explicit pass marker `结论：通过` / `结论: 通过`), and when `require_publish_review=True`: `08-publish-review.md` exists, contains explicit pass marker, and file mtime / review timestamp is ≤72 hours old.
  - `blog_draft_push.py`:
    - Runs `run_preflight(..., require_publish_review=False)`, uploads multipart `POST {base_url}/api/blog/drafts` (or `PUT .../drafts/{recordId}` when `--record-id` given) with `status=待审核`, returns `{recordId, wikiNodeToken, docId, reviewUrl, status}` and optionally updates `选题与内容管线` (`关联博客RecordID`, `博客审阅链接`, `管线状态=已进博客CMS`).
  - `blog_publish.py`:
    - Runs `run_preflight(..., require_publish_review=True)` (enforces all 4 gates: claim-check + ≤72h independent fresh review + preflight + CMS record ID present).
    - Flips `Sealos 官网博客文章` (`tbl9SIEo9TQGTqqB`) record `发布状态` to `待发布` via `LarkClient.upsert_record`.
    - Polls up to 90s (`interval=5s`, injectable clock/fetcher for tests): checks `tbl9SIEo9TQGTqqB` status becomes `已发布` (if `发布失败`, immediately reads `同步状态说明`, marks `选题与内容管线` as `阻塞`, and exits non-zero) AND verifies `https://sealos.cn/blog/<slug>` returns HTTP 200 with title present in HTML.
    - Updates `选题与内容管线` (`管线状态=已发布`, `博客审阅链接=https://sealos.cn/blog/<slug>`).

- [ ] **Step 1: Write failing tests in `operations/scripts/tests/test_blog_pipeline.py`**
  Cover: Review Focus #4 (rejects missing/failed `claim-check.md`, rejects missing/failed/`>72h` `08-publish-review.md`, rejects invalid slug/category/length/`TODO-verify`/broken internal link; rejects publish when Feishu status transitions to `发布失败` and marks topic `阻塞`); verifies happy-path draft push & publish-verify HTTP 200 + pipeline update; verifies fail-closed when `BLOG_DRAFT_KEYS` is missing.
- [ ] **Step 2: Run tests to verify failure**
- [ ] **Step 3: Implement `blog_insights.py`, `blog_preflight.py`, `blog_draft_push.py`, `blog_publish.py`**
- [ ] **Step 4: Run tests to verify PASS**
  Run: `python3 -m unittest discover -s operations/scripts/tests -v`
  Expected: PASS.
- [ ] **Step 5: Commit Task 3**

---

### Task 4: Ops Agent Rules, Skill, README, and Feishu Database Bootstrap Script

**Files:**
- Create: `operations/AGENTS.md`
- Create: `operations/skills/sealos-blog-ops/SKILL.md`
- Modify: `operations/README.md`
- Create: `operations/scripts/seed_content.py` (starter Job specs, truth doc templates, root index copy)
- Create: `operations/scripts/init_feishu_db.py` (idempotent Feishu DB bootstrapper)
- Test: `operations/scripts/tests/test_init_feishu_db.py`

**Interfaces:**
- `init_feishu_db.py`:
  - Idempotently:
    1. Grants bot `cli_a95e23f056ba5cc2` admin/member access to `Sealos 国区运营` space (`7659369499686112212`) via `--as user` (only if not already a member; skips if already present).
    2. Renames `tblM588xYVAHylTo` to `任务总表`, renames primary column `fldDTrJfyE` to `任务ID`, creates missing columns with exact spec types/options, deletes empty placeholder rows where `任务ID` is blank.
    3. Creates `每日执行清单` table in Base `WP0LbayJbar3wAsZ5M3cV9tInhY` if absent.
    4. Creates child Wiki nodes under `官网运营（禁删）` (`HJsFwORW3iDq5RkbL9tcxOj3nff`) if absent:
       - `任务说明书` (docx folder) → 8 starter Job docs (`patrol`, `health-check`, `blog-insights-daily`, `search-daily`, `topic-mining`, `content-shift`, `blog-auto-publish`, `daily-report`)
       - `选题与内容管线` (bitable with exact 13 columns, primary `选题编号`, blank default rows removed)
       - `产品真源与决策` (docx folder) → `运营铁律与拍板记录`, `Sealos 事实真相`, `真实经历库`
       - `运营报告归档` (docx folder) → `日报`, `周报`, `站长分析`
    5. Upserts all 8 starter Jobs into `任务总表` with their live `作业书文档` URL & `作业书Token` (`search-daily` seeded `暂停`, all others `启用`).
    6. Writes navigation index into `官网运营（禁删）` root doc and writes all discovered/created IDs into `operations/config/feishu.json`.

- [ ] **Step 1: Write failing tests in `operations/scripts/tests/test_init_feishu_db.py`**
  Verify idempotency (second run creates zero duplicate tables/nodes/jobs), exact 8 starter jobs (`search-daily` = `暂停`), and `config/feishu.json` schema output.
- [ ] **Step 2: Implement `operations/AGENTS.md`, `operations/skills/sealos-blog-ops/SKILL.md`, `operations/README.md`, `seed_content.py`, `init_feishu_db.py`**
- [ ] **Step 3: Run unit tests to verify PASS**
- [ ] **Step 4: Commit Task 4**

---

### Task 5: Live Feishu Database Initialization & End-to-End Verification

- [ ] **Step 1: Run `python3 operations/scripts/init_feishu_db.py` against live Feishu `官网运营（禁删）`**, creating the full structure, granting bot `cli_a95e23f056ba5cc2`, populating `operations/config/feishu.json`.
- [ ] **Step 2: Verify bot-identity read/write end-to-end**:
  - `python3 operations/scripts/checklist.py` (generates today's `每日执行清单` in Feishu via `--as bot`)
  - `python3 operations/scripts/fetch_job.py content-shift` (reads live Job doc from Feishu via `--as bot`)
  - `python3 operations/scripts/health_check.py` (verifies `sealos.cn/blog`, sitemap, Feishu)
  - `python3 operations/scripts/blog_insights.py` (verifies live `/api/blog/insights` snapshot)
  - `python3 operations/scripts/ops_inventory.py` (verifies clean exit code `0` or `10` with real output)
- [ ] **Step 3: Commit updated `operations/config/feishu.json`** (containing real Feishu node/table IDs, zero secrets) and run full verification:
  - `python3 -m unittest discover -s operations/scripts/tests -v`
  - `pnpm lint:check` & `pnpm typecheck` & `pnpm test:blog` (verify zero regressions on `v1`)
