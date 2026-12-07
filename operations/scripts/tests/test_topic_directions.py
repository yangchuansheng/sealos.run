from __future__ import annotations

import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent.parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))


class FakeDirectionsLarkClient:
    def __init__(self, tables: dict[tuple[str, str], list[dict[str, Any]]]) -> None:
        self.tables = {k: [dict(r, fields=dict(r.get("fields") or {})) for r in v] for k, v in tables.items()}
        self._seq = 0
        self.upserts: list[tuple[str, str, str | None, dict[str, Any]]] = []

    def list_records(self, base_token: str, table_id: str, *, identity: str | None = None) -> list[dict[str, Any]]:
        return [dict(r, fields=dict(r.get("fields") or {})) for r in self.tables.get((base_token, table_id), [])]

    def upsert_record(
        self,
        base_token: str,
        table_id: str,
        fields: dict[str, Any],
        *,
        record_id: str | None = None,
        identity: str | None = None,
    ) -> dict[str, Any]:
        self.upserts.append((base_token, table_id, record_id, dict(fields)))
        rows = self.tables.setdefault((base_token, table_id), [])
        if record_id:
            for r in rows:
                if r["record_id"] == record_id:
                    r["fields"].update(fields)
                    return {"created": False, "record_id": record_id}
            raise AssertionError(f"record_id not found: {record_id}")
        self._seq += 1
        new_id = f"rec_new_{self._seq}"
        rows.append({"record_id": new_id, "fields": dict(fields)})
        return {"created": True, "record": {"record_id_list": [new_id]}}


def _sample_cfg() -> dict[str, Any]:
    return {
        "tenant_base_url": "https://fael3z0zfze.feishu.cn",
        "ops_space": {
            "topics_base": {
                "node_token": "N_TOPICS",
                "base_token": "B_TOPICS",
                "table_id": "T_TOPICS",
                "directions_table_id": "T_DIRS",
            }
        },
        "blog_cms": {
            "index_base_token": "B_CMS",
            "index_table_id": "T_CMS",
        },
    }


class TestTopicDirections(unittest.TestCase):
    def test_analyze_directions_computes_coverage_gaps_cms_legacy_and_recommendations(self) -> None:
        import topic_directions

        cfg = _sample_cfg()
        client = FakeDirectionsLarkClient(
            {
                ("B_TOPICS", "T_DIRS"): [
                    {
                        "record_id": "d1",
                        "fields": {
                            "方向编号": "DIR-001",
                            "方向名称": "Zeabur 12/31 停服迁移",
                            "优先级": "P0",
                            "状态": "活跃",
                            "实体词池": "n8n, WordPress, Next.js",
                            "意图词池": "迁移教程, 替代方案",
                            "修饰与地区变体词": "搬家, 託管",
                            "博客分类": "DevOps 实践",
                            "目标载体与防互抢": "不与 /use-cases/migrate-from-zeabur 互抢",
                            "必绑内链目标": "/use-cases/migrate-from-zeabur, /pricing/payg",
                            "时效截止与备注": "截止 2026-12-31（停服窗口）",
                            "进度总览": "",
                        },
                    },
                    {
                        "record_id": "d2",
                        "fields": {
                            "方向编号": "DIR-002",
                            "方向名称": "容器高频故障排查",
                            "优先级": "P1",
                            "状态": "活跃",
                            "实体词池": "Docker容器",
                            "意图词池": "502排查, CrashLoopBackOff排查",
                            "修饰与地区变体词": "上线失败",
                            "博客分类": "故障排查",
                            "目标载体与防互抢": "不与 /products/launchpad 互抢",
                            "必绑内链目标": "/products/launchpad",
                            "时效截止与备注": "",
                            "进度总览": "",
                        },
                    },
                    {
                        "record_id": "d3",
                        "fields": {
                            "方向编号": "DIR-003",
                            "方向名称": "数据库高可用与备份",
                            "优先级": "P1",
                            "状态": "活跃",
                            "实体词池": "PostgreSQL, Redis",
                            "意图词池": "高可用",
                            "修饰与地区变体词": "",
                            "博客分类": "数据库管理",
                            "目标载体与防互抢": "不与 /products/database 互抢",
                            "必绑内链目标": "/products/database",
                            "时效截止与备注": "",
                            "进度总览": "",
                        },
                    },
                ],
                ("B_TOPICS", "T_TOPICS"): [
                    {
                        "record_id": "t1",
                        "fields": {
                            "选题编号": "SL-001",
                            "选题标题": "Zeabur 迁移 n8n 全攻略",
                            "目标Slug": "zeabur-migrate-n8n",
                            "博客分类": "DevOps 实践",
                            "优先级": "P0",
                            "来源方向": "DIR-001",
                            # Single article merges two synonymous intents -> both count as covered!
                            "覆盖组合": "n8n | 迁移教程, n8n | 替代方案",
                            "管线状态": "briefed",
                        },
                    },
                    {
                        "record_id": "t2",
                        "fields": {
                            "选题编号": "SL-002",
                            "选题标题": "Zeabur 迁移 WordPress 实操",
                            "目标Slug": "zeabur-migrate-wordpress",
                            "博客分类": "DevOps 实践",
                            "优先级": "P0",
                            "来源方向": "DIR-001",
                            "覆盖组合": "WordPress | 迁移教程",
                            "管线状态": "阻塞",
                        },
                    },
                    {
                        "record_id": "t3",
                        "fields": {
                            "选题编号": "SL-003",
                            "选题标题": "已弃用草稿不应计入覆盖",
                            "目标Slug": "deprecated-nextjs",
                            "博客分类": "DevOps 实践",
                            "优先级": "P1",
                            "来源方向": "DIR-001",
                            "覆盖组合": "Next.js | 迁移教程",
                            "管线状态": "弃用",
                        },
                    },
                    {
                        "record_id": "t4",
                        "fields": {
                            "选题编号": "SL-004",
                            "选题标题": "Docker 容器 502 与 CrashLoopBackOff 排查",
                            "目标Slug": "docker-502-crashloop",
                            "博客分类": "故障排查",
                            "优先级": "P1",
                            "来源方向": "DIR-002",
                            "覆盖组合": "Docker容器 | 502排查, Docker容器 | CrashLoopBackOff排查",
                            "管线状态": "待复审",
                        },
                    },
                ],
                ("B_CMS", "T_CMS"): [
                    {
                        "record_id": "c1",
                        "fields": {
                            "标题": "在 Kubernetes 上运行 PostgreSQL 高可用数据库实战",
                            "Slug": "database-on-kubernetes",
                            "分类": "数据库管理",
                            "标签": "PostgreSQL, 高可用",
                            "发布状态": "已发布",
                        },
                    }
                ],
            }
        )

        report = topic_directions.analyze_directions(client, cfg, today=date(2026, 12, 7))
        by_id = {d["direction_id"]: d for d in report["directions"]}

        # DIR-001: 3*2=6 total; n8n(2, briefed) + WordPress|迁移教程(1, blocked) = 3 covered; Next.js 弃用 ignored -> 3 uncovered
        d1 = by_id["DIR-001"]
        self.assertEqual(d1["total_combos"], 6)
        self.assertEqual(d1["covered_count"], 3)
        self.assertEqual(d1["uncovered_count"], 3)
        self.assertEqual(d1["coverage_pct"], 50.0)
        self.assertIn("Next.js | 迁移教程", d1["uncovered"])
        self.assertIn("WordPress | 替代方案", d1["uncovered"])
        d1_codes = {r["code"] for r in d1["recommendations"]}
        self.assertIn("URGENT_DEADLINE", d1_codes)
        self.assertIn("BLOCKED_TOPICS", d1_codes)

        # DIR-002: 1*2=2 total, both covered by SL-004 (待复审) -> 100% covered -> DIRECTION_COMPLETE
        d2 = by_id["DIR-002"]
        self.assertEqual(d2["covered_count"], 2)
        self.assertEqual(d2["uncovered_count"], 0)
        self.assertEqual(d2["coverage_pct"], 100.0)
        self.assertIn("DIRECTION_COMPLETE", {r["code"] for r in d2["recommendations"]})

        # DIR-003: PostgreSQL | 高可用 matched via legacy published CMS post; Redis | 高可用 uncovered + briefed==0 -> NEEDS_MINING
        d3 = by_id["DIR-003"]
        self.assertEqual(d3["covered_count"], 1)
        self.assertEqual(d3["covered"][0]["source"], "cms_legacy")
        self.assertEqual(d3["uncovered"], ["Redis | 高可用"])
        self.assertIn("NEEDS_MINING", {r["code"] for r in d3["recommendations"]})

        # Category gaps must report categories with 0 published/active items (e.g. 安全加固, 性能优化)
        self.assertIn("安全加固", report["empty_categories"])
        self.assertNotIn("数据库管理", report["empty_categories"])

        # Sync progress writes to Feishu once, and second sync with no changes writes 0 times
        synced1 = topic_directions.sync_direction_progress(client, cfg, report)
        self.assertEqual(synced1, 3)
        self.assertIn("总 6", client.tables[("B_TOPICS", "T_DIRS")][0]["fields"]["进度总览"])
        upserts_after_first = len(client.upserts)
        report2 = topic_directions.analyze_directions(client, cfg, today=date(2026, 12, 7))
        synced2 = topic_directions.sync_direction_progress(client, cfg, report2)
        self.assertEqual(synced2, 0)
        self.assertEqual(len(client.upserts), upserts_after_first)

    def test_add_topic_validates_dedups_auto_increments_and_syncs_progress(self) -> None:
        import topic_directions

        cfg = _sample_cfg()
        client = FakeDirectionsLarkClient(
            {
                ("B_TOPICS", "T_DIRS"): [
                    {
                        "record_id": "d1",
                        "fields": {
                            "方向编号": "DIR-001",
                            "方向名称": "Zeabur 12/31 停服迁移",
                            "优先级": "P0",
                            "状态": "活跃",
                            "实体词池": "n8n, WordPress",
                            "意图词池": "迁移教程",
                            "博客分类": "DevOps 实践",
                            "进度总览": "",
                        },
                    }
                ],
                ("B_TOPICS", "T_TOPICS"): [
                    {
                        "record_id": "t1",
                        "fields": {
                            "选题编号": "SL-003",
                            "选题标题": "Zeabur 迁移 n8n",
                            "目标Slug": "zeabur-migrate-n8n",
                            "博客分类": "DevOps 实践",
                            "优先级": "P0",
                            "来源方向": "DIR-001",
                            "覆盖组合": "n8n | 迁移教程",
                            "管线状态": "briefed",
                        },
                    }
                ],
                ("B_CMS", "T_CMS"): [
                    {
                        "record_id": "c1",
                        "fields": {
                            "标题": "Docker 容器安全",
                            "Slug": "docker-security-best-practices",
                            "分类": "Docker 容器技术",
                            "发布状态": "已发布",
                        },
                    }
                ],
            }
        )

        with tempfile.TemporaryDirectory() as tmp:
            locks_dir = Path(tmp) / ".locks"

            # 1. Duplicate CMS slug refused
            with self.assertRaises(topic_directions.TopicDirectionError):
                topic_directions.add_topic_card(
                    client,
                    cfg,
                    title="重复老文",
                    keyword="Docker 安全",
                    intent="教程实战",
                    category="Docker 容器技术",
                    slug="docker-security-best-practices",
                    evidence="https://sealos.cn/blog",
                    anti_cannibal="ok",
                    locks_dir=locks_dir,
                    today=date(2026, 12, 7),
                )

            # 2. Duplicate covered combo in same direction refused
            with self.assertRaises(topic_directions.TopicDirectionError):
                topic_directions.add_topic_card(
                    client,
                    cfg,
                    title="再写一篇 Zeabur 迁 n8n",
                    keyword="Zeabur 迁移 n8n",
                    intent="部署指南",
                    category="DevOps 实践",
                    slug="zeabur-migrate-n8n-v2",
                    evidence="https://sealos.cn/use-cases/migrate-from-zeabur",
                    anti_cannibal="不互抢",
                    direction_id="DIR-001",
                    covered_combos="n8n | 迁移教程",
                    priority="P0",
                    locks_dir=locks_dir,
                    today=date(2026, 12, 7),
                )

            # 3. Valid new topic auto-assigns SL-004, inherits DIR-001 priority P0, and updates 进度总览
            created = topic_directions.add_topic_card(
                client,
                cfg,
                title="从 Zeabur 迁移 WordPress 到 Sealos 完整实操",
                keyword="Zeabur 迁移 WordPress, WordPress 搬家",
                intent="部署指南",
                category="DevOps 实践",
                slug="zeabur-migrate-wordpress-guide",
                evidence="https://sealos.cn/use-cases/migrate-from-zeabur (200)",
                anti_cannibal="聚焦 WordPress 数据与镜像迁移，不与总转化页互抢",
                direction_id="DIR-001",
                covered_combos="WordPress | 迁移教程",
                sync_progress=True,
                locks_dir=locks_dir,
                today=date(2026, 12, 7),
            )
            self.assertEqual(created["topic_id"], "SL-004")
            self.assertEqual(created["priority"], "P0")
            self.assertEqual(created["status"], "briefed")
            self.assertIn("已覆 2", client.tables[("B_TOPICS", "T_DIRS")][0]["fields"]["进度总览"])


if __name__ == "__main__":
    unittest.main()
