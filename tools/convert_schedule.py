#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Конвертер расписания уроков школы № 62 (Гомель) из CSV в JSON.

Исходники — листы Google Sheets, экспортированные в CSV:
  data/source/schedule-1-4.csv    (1–4 классы)
  data/source/schedule-5-11.csv   (5–11 классы)

Запуск:
  python tools/convert_schedule.py

Скрипт не требует сторонних библиотек. При появлении нового предмета
добавьте его в SUBJECT_MAP ниже и в data/subjects.json.

После записи data/schedule.json автоматически пересобирается data/data.js,
который загружает index.html при открытии двойным щелчком.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from pathlib import Path

from build_data import build as build_runtime_data

ROOT = Path(__file__).resolve().parent.parent

DAYS = {
    "понедельник": "mon",
    "вторник": "tue",
    "среда": "wed",
    "четверг": "thu",
    "пятница": "fri",
    "суббота": "sat",
}

CLASS_RE = re.compile(r"(\d{1,2})\s*([А-ЯЁA-Z])\s*класс", re.I)
ROOMS_RE = re.compile(r"\s*(\d{1,2}\s*-\s*\d{1,2}(?:\s*/\s*\d{1,2}\s*-\s*\d{1,2})*)\s*$")
GROUP_RE = re.compile(r"\s*\((б|п|\d{1,2})\)\s*$", re.I)
DIGITS_RE = re.compile(r"^\d{1,2}$")

# Нормализованное название предмета -> ключ в data/subjects.json
SUBJECT_MAP = {
    "математика": "math",
    "русский язык": "ru-lang",
    "русская литература": "ru-lit",
    "белорусский язык": "be-lang",
    "белорусская литература": "be-lit",
    "иностранный язык": "foreign",
    "история беларуси": "hist-by",
    "всемирная история": "hist-world",
    "история в контексте всемирной истории": "hist-integrated",
    "обществоведение": "social",
    "география": "geo",
    "биология": "bio",
    "химия": "chem",
    "физика": "phys",
    "астрономия": "astro",
    "информатика": "it",
    "физическая культура и здоровье": "pe",
    "трудовое обучение": "tech",
    "черчение": "drawing",
    "основы безопасности жизнедеятельности": "obzh",
    "человек и мир": "world",
    "музыка": "music",
    "изобразительное искусство": "art",
    "искусство (отечественная и мировая художественная культура)": "art-mhk",
    "обучение грамоте (обучение чтению)": "literacy-read",
    "обучение грамоте (обучение письму)": "literacy-write",
    "технология": "tech",
}

TYPO_FIXES = {
    "искусстово": "искусство",
    "изобразитльное": "изобразительное",
    "жизнидеятельности": "жизнедеятельности",
}


def norm_space(value: str) -> str:
    return " ".join(value.replace("\xa0", " ").split())


def read_csv(path: Path) -> list[list[str]]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.reader(fh))


def split_top_level(value: str) -> list[str]:
    """Делит строку по «/», не задевая скобки: «трудовое(б)/химия(п)»."""
    parts: list[str] = []
    depth = 0
    current = ""
    for char in value:
        if char in "([":
            depth += 1
        elif char in ")]":
            depth = max(0, depth - 1)
        if char == "/" and depth == 0:
            parts.append(current)
            current = ""
        else:
            current += char
    parts.append(current)
    return parts


def normalize_subject_name(value: str) -> str:
    name = norm_space(value).lower()
    for wrong, right in TYPO_FIXES.items():
        name = name.replace(wrong, right)
    return norm_space(name)


def parse_subject_cell(raw: str, location: str, known_keys: set[str]) -> list[dict]:
    """«информатика/ иностранный язык 3-5/2-7» -> два предмета с кабинетами."""
    value = norm_space(raw).replace("\\", "/")
    rooms: list[str] = []

    rooms_match = ROOMS_RE.search(value)
    if rooms_match:
        rooms = [norm_space(part) for part in rooms_match.group(1).split("/") if part.strip()]
        value = value[: rooms_match.start()].strip()

    entries: list[dict] = []
    for part in split_top_level(value):
        part = norm_space(part)
        if not part:
            continue
        group = None
        group_match = GROUP_RE.search(part)
        if group_match:
            group = group_match.group(1).lower()
            part = part[: group_match.start()].strip()

        name = normalize_subject_name(part)
        key = SUBJECT_MAP.get(name)
        if key is None:
            raise ValueError(f"{location}: неизвестный предмет «{part}» (строка «{raw}»)")
        if key not in known_keys:
            raise ValueError(f"{location}: предмет «{part}» не описан в subjects.json (ключ {key})")

        entries.append({"key": key, "group": group, "rooms": []})

    if not entries:
        raise ValueError(f"{location}: пустой предмет (строка «{raw}»)")
    if not rooms:
        pass
    elif len(entries) == 1:
        # один предмет, несколько групп/кабинетов
        entries[0]["rooms"] = rooms
    elif len(rooms) >= len(entries):
        # последнему предмету достаются все оставшиеся кабинеты
        # (например, «информатика/иностранный язык 3-5/3-4/3-6»)
        for index, entry in enumerate(entries):
            entry["rooms"] = [rooms[index]] if index < len(entries) - 1 else rooms[index:]
    elif len(rooms) == 1:
        for entry in entries:
            entry["rooms"] = [rooms[0]]
    else:
        for index, entry in enumerate(entries):
            entry["rooms"] = [rooms[index]] if index < len(rooms) else []
    return entries


def parse_schedule_file(path: Path, known_keys: set[str]) -> tuple[list[dict], dict]:
    rows = read_csv(path)
    if not rows:
        raise ValueError(f"{path}: пустой файл")

    header_index = None
    classes: list[dict] = []
    for index, row in enumerate(rows):
        found = []
        for cell in row:
            match = CLASS_RE.search(cell)
            if match:
                grade = int(match.group(1))
                letter = match.group(2).upper()
                found.append(
                    {
                        "id": f"{grade}{letter}",
                        "grade": grade,
                        "letter": letter,
                        "shift": 2 if grade in (6, 7) else 1,
                    }
                )
        if len(found) >= 3:
            header_index = index
            classes = found
            break

    if header_index is None:
        raise ValueError(f"{path}: не найдена строка с названиями классов")
    if len({item['id'] for item in classes}) != len(classes):
        raise ValueError(f"{path}: в шапке повторяются классы")

    lessons: dict[str, dict[str, list[dict]]] = {item["id"]: {} for item in classes}
    seen_days: set[str] = set()

    for index in range(header_index + 1, len(rows)):
        row = rows[index]
        if not row:
            continue
        first = row[0].strip().lower()
        day_key = DAYS.get(first)
        if day_key is None:
            continue
        if day_key in seen_days:
            raise ValueError(f"{path}: день «{row[0]}» встречается дважды")
        seen_days.add(day_key)

        pairs = [
            column
            for column in range(1, len(row) - 1)
            if DIGITS_RE.match(row[column].strip())
        ]
        if len(pairs) != len(classes):
            raise ValueError(
                f"{path}: в дне «{row[0]}» найдено {len(pairs)} колонок уроков, "
                f"а классов — {len(classes)}"
            )

        day_lessons: dict[str, list[dict]] = {item["id"]: [] for item in classes}

        block_rows = [row]
        for next_row in rows[index + 1 :]:
            if not next_row or next_row[0].strip():
                break
            block_rows.append(next_row)

        for block_row in block_rows:
            for column, class_info in zip(pairs, classes):
                number_raw = block_row[column].strip() if column < len(block_row) else ""
                subject_raw = block_row[column + 1].strip() if column + 1 < len(block_row) else ""
                if not number_raw or not subject_raw:
                    continue
                number = int(number_raw)
                if not 1 <= number <= 8:
                    raise ValueError(f"{path}: подозрительный номер урока {number} в «{row[0]}»")
                location = f"{path.name}, {class_info['id']}, {row[0]}, урок {number}"
                day_lessons[class_info["id"]].append(
                    {
                        "n": number,
                        "subjects": parse_subject_cell(subject_raw, location, known_keys),
                    }
                )

        for class_info in classes:
            items = sorted(day_lessons[class_info["id"]], key=lambda item: item["n"])
            numbers = [item["n"] for item in items]
            if len(numbers) != len(set(numbers)):
                raise ValueError(f"{path}: повторяются номера уроков у {class_info['id']} в {row[0]}")
            lessons[class_info["id"]][day_key] = items

    for class_info in classes:
        for day_key in DAYS.values():
            lessons[class_info["id"]].setdefault(day_key, [])
        # в JSON попадают только будни, по которым есть данные
        lessons[class_info["id"]] = {
            day_key: lessons[class_info["id"]][day_key]
            for day_key in ("mon", "tue", "wed", "thu", "fri")
        }

    return classes, lessons


def main() -> int:
    parser = argparse.ArgumentParser(description="CSV -> JSON для расписания школы № 62")
    parser.add_argument("--source-dir", type=Path, default=ROOT / "data" / "source")
    parser.add_argument("--out", type=Path, default=ROOT / "data" / "schedule.json")
    parser.add_argument("--subjects", type=Path, default=ROOT / "data" / "subjects.json")
    args = parser.parse_args()

    subjects = json.loads(args.subjects.read_text(encoding="utf-8"))
    known_keys = set(subjects)

    sources = [
        args.source_dir / "schedule-1-4.csv",
        args.source_dir / "schedule-5-11.csv",
    ]
    for source in sources:
        if not source.exists():
            print(f"Не найден файл: {source}", file=sys.stderr)
            return 1

    all_classes: list[dict] = []
    all_lessons: dict[str, dict[str, list[dict]]] = {}
    for source in sources:
        classes, lessons = parse_schedule_file(source, known_keys)
        for class_info in classes:
            if class_info["id"] in all_lessons:
                print(f"Класс {class_info['id']} встречается в двух файлах", file=sys.stderr)
                return 1
            all_classes.append(class_info)
        all_lessons.update(lessons)

    all_classes.sort(key=lambda item: (item["grade"], item["letter"]))
    ordered_lessons = {item["id"]: all_lessons[item["id"]] for item in all_classes}

    data = {
        "year": "2026/2027",
        "period": {
            "ru": "I полугодие 2026/2027 учебного года",
            "be": "I паўгоддзе 2026/2027 навучальнага года",
        },
        "days": ["mon", "tue", "wed", "thu", "fri"],
        "classes": all_classes,
        "lessons": ordered_lessons,
    }

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    runtime_out = build_runtime_data(args.out)

    total = sum(len(items) for days in ordered_lessons.values() for items in days.values())
    print(f"Готово: {len(all_classes)} классов, {total} уроков за неделю")
    print(f"Записано: {args.out}")
    print(f"Собрано для браузера: {runtime_out}")
    for class_info in all_classes:
        count = sum(len(items) for items in ordered_lessons[class_info["id"]].values())
        print(f"  {class_info['id']:>3} — {count} уроков")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
