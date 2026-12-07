#!/usr/bin/env python3
"""Converte a planilha de medidas para o JSON privado de carga única.

Uso (uma vez):
    python tools/import-legado-medidas.py "caminho/0405_Medidas_registro.xlsx"

Regras:
- Peso: usa somente a coluna B da aba "Peso" (valor bruto). A coluna D é média e é ignorada.
- Geral: usa somente células SEM fórmula nas colunas de medidas (F..V).
- Linhas da Geral em que todas as medidas são fórmula são descartadas.
- % gordura (W) só entra quando umbigo, quadril e pescoço são brutos.
- Peso gordo/magro (X/Y) não entram: dependem da média mensal de peso.
- Datas iguais entre "Peso" e "Geral" são mescladas, preservando o peso real da aba Peso.

O JSON gerado é privado e não deve ser commitado.
"""
import json
import sys
from datetime import date, datetime, timezone
from pathlib import Path

try:
    import openpyxl
except ImportError:
    sys.exit("Instale openpyxl: pip install openpyxl")

MEASURE_COLUMNS = {
    6: "umbigo",
    7: "quadril",
    8: "cintura",
    9: "pescoco",
    10: "coxaE",
    12: "coxaD",
    14: "bracoE",
    16: "bracoD",
    18: "busto",
    19: "baixoBusto",
    20: "seioE",
    21: "seioD",
    22: "costas",
}
BODY_FAT_COLUMN = 23

FULLY_DERIVED_DATES = {
    date(2021, 6, 1),
    date(2021, 7, 1),
    date(2021, 8, 1),
    date(2022, 6, 1),
    date(2022, 7, 1),
    date(2022, 11, 1),
    date(2023, 2, 21),
    date(2023, 4, 10),
}


def is_formula(value):
    return isinstance(value, str) and value.startswith("=")


def as_number(value):
    if value in (None, "", "-"):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if number == number else None


def clean_text(value):
    if value is None:
        return ""
    return " ".join(str(value).replace("\n", " ").split()).strip()


def merge_notes(*notes):
    seen = []
    for note in notes:
        note = clean_text(note)
        if note and note not in seen:
            seen.append(note)
    return " · ".join(seen)


def main():
    if len(sys.argv) != 2:
        sys.exit("Informe o caminho do .xlsx")
    source = Path(sys.argv[1])
    formulas = openpyxl.load_workbook(source, data_only=False)
    values = openpyxl.load_workbook(source, data_only=True)
    generated_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")

    records = {}
    raw_weights = 0
    derived_weights = 0
    raw_measures = 0
    partial_rows = 0

    # 1) Pesos reais: aba Peso, coluna B.
    weight_sheet = formulas["Peso"]
    for row in range(2, weight_sheet.max_row + 1):
        day = weight_sheet.cell(row, 1).value
        if not isinstance(day, datetime):
            continue
        weight_cell = weight_sheet.cell(row, 2)
        if is_formula(weight_cell.value):
            # Linhas de resumo mensal: B aponta para a média (D). Não são pesagens.
            derived_weights += 1
            continue
        weight = as_number(weight_cell.value)
        if weight is None:
            continue
        key = day.date().isoformat()
        records[key] = {
            "id": f"med-legado-{key}",
            "date": key,
            "weightKg": weight,
            "note": clean_text(weight_sheet.cell(row, 3).value),
            "measures": {},
            "source": "legacy-peso",
            "createdAt": generated_at,
            "updatedAt": generated_at,
            "deleted": False,
        }
        raw_weights += 1

    # 2) Medidas: aba Geral, somente células sem fórmula.
    measure_sheet = formulas["Geral"]
    value_sheet = values["Geral"]
    for row in range(2, measure_sheet.max_row + 1):
        day = measure_sheet.cell(row, 1).value
        if not isinstance(day, datetime):
            continue
        day = day.date()
        measures = {}
        derived = 0
        for column, key in MEASURE_COLUMNS.items():
            cell = measure_sheet.cell(row, column)
            value = value_sheet.cell(row, column).value
            if value in (None, ""):
                continue
            if is_formula(cell.value):
                derived += 1
                continue
            number = as_number(value)
            if number is not None:
                measures[key] = number
        if not measures:
            continue
        if day in FULLY_DERIVED_DATES:
            continue
        if derived:
            partial_rows += 1
        raw_measures += 1

        # % gordura só quando os três insumos são brutos.
        raw_columns = {
            column
            for column in (6, 7, 9)
            if not is_formula(measure_sheet.cell(row, column).value)
            and as_number(value_sheet.cell(row, column).value) is not None
        }
        body_fat = None
        if raw_columns == {6, 7, 9}:
            body_fat = as_number(value_sheet.cell(row, BODY_FAT_COLUMN).value)
        if body_fat is not None:
            measures["bodyFatPct"] = body_fat

        key = day.isoformat()
        note = clean_text(measure_sheet.cell(row, 2).value)
        if key in records:
            record = records[key]
            record["measures"] = measures
            record["note"] = merge_notes(record["note"], note)
            record["source"] = "legacy-merged"
        else:
            records[key] = {
                "id": f"med-legado-{key}",
                "date": key,
                "weightKg": None,
                "note": note,
                "measures": measures,
                "source": "legacy-geral",
                "createdAt": generated_at,
                "updatedAt": generated_at,
                "deleted": False,
            }

    ordered = [records[key] for key in sorted(records)]
    weights = [record for record in ordered if record["weightKg"] is not None]
    measured = [record for record in ordered if record["measures"]]
    merged = [record for record in ordered if record["source"] == "legacy-merged"]
    measure_only = [record for record in ordered if record["weightKg"] is None]

    payload = {
        "schema": 1,
        "source": source.name,
        "generatedAt": generated_at,
        "heightCm": 176,
        "stats": {
            "records": len(ordered),
            "weights": len(weights),
            "measured": len(measured),
            "merged": len(merged),
            "measureOnly": len(measure_only),
            "rawPesoRows": raw_weights,
            "derivedPesoRows": derived_weights,
            "rawGeralMeasureRows": raw_measures,
            "partialGeralRows": partial_rows,
            "droppedGeralRows": len(FULLY_DERIVED_DATES),
            "firstDate": ordered[0]["date"] if ordered else "",
            "lastDate": ordered[-1]["date"] if ordered else "",
            "lastWeight": weights[-1]["weightKg"] if weights else None,
        },
        "records": ordered,
    }

    output = Path(__file__).with_name("legado-medidas.json")
    output.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Gerado: {output}")
    print(json.dumps(payload["stats"], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
