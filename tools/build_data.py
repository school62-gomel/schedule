#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Собирает data/data.js из JSON-файлов.

data/data.js нужен, чтобы сайт работал при открытии index.html двойным
щелчком (file://), где браузер не разрешает fetch() локальных JSON-файлов.

Запуск после правки любого JSON:
    python tools/build_data.py
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
OUTPUT = DATA_DIR / "data.js"

SOURCES = {
    "schedule": DATA_DIR / "schedule.json",
    "subjects": DATA_DIR / "subjects.json",
    "bells": DATA_DIR / "bells.json",
    "site": DATA_DIR / "site.json",
}


def read_json(path: Path):
    with path.open(encoding="utf-8") as file:
        return json.load(file)


def build(schedule_path: Path | None = None) -> Path:
    sources = dict(SOURCES)
    if schedule_path is not None:
        sources["schedule"] = Path(schedule_path)

    bundle = {}
    for key, path in sources.items():
        if not path.exists():
            raise FileNotFoundError(f"Не найден файл данных: {path}")
        bundle[key] = read_json(path)

    payload = json.dumps(bundle, ensure_ascii=False, indent=2)
    # Эти символы формально допустимы в JSON, но ломают JavaScript-строки.
    payload = payload.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")

    header = (
        "/* Автоматически собран из файлов data/*.json.\n"
        "   Не редактируйте вручную: python tools/build_data.py */\n"
    )
    OUTPUT.write_text(header + "window.SCHOOL62_DATA = " + payload + ";\n", encoding="utf-8")
    return OUTPUT


def main() -> int:
    output = build()
    size_kb = output.stat().st_size / 1024
    print(f"Готово: {output} ({size_kb:.1f} КБ)")
    print("Файлы data/*.json читаются браузером через data/data.js.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
