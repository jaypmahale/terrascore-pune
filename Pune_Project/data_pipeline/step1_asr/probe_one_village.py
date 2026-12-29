import argparse
import json
import time
from datetime import date
from pathlib import Path

from scrape_asr import (
    make_driver,
    safe_get,
    DEFAULT_URL,
    select_year,
    select_by_value_retry,
    wait_for_village_options,
    trigger_search,
    wait_for_tables,
    parse_tables,
)

TALUKA_VALUE = "54"      # Haveli
VILLAGE_VALUE = "49756"  # Pune City


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--taluka", default=TALUKA_VALUE)
    ap.add_argument("--village", default=VILLAGE_VALUE)
    ap.add_argument("--out", default=r"..\..\L3_Market\asr\probe_urban_raw.json")
    ap.add_argument("--no-headless", action="store_true")
    args = ap.parse_args()

    driver = make_driver(headless=not args.no_headless)
    driver.implicitly_wait(10)

    if not safe_get(driver, DEFAULT_URL):
        raise SystemExit("Could not load eASR page")

    select_year(driver, "13")

    select_by_value_retry(driver, "ddlTaluka", args.taluka)
    time.sleep(2)
    wait_for_village_options(driver)

    select_by_value_retry(driver, "ddlVillage", args.village)
    time.sleep(2)

    trigger_search(driver)
    wait_for_tables(driver)

    tables = parse_tables(driver.page_source)

    rec = {
        "district": "Pune",
        "taluka_value": args.taluka,
        "village_value": args.village,
        "url": driver.current_url,
        "retrieved": date.today().isoformat(),
        "tables": tables,
    }

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps([rec], ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"Saved probe to {out_path}")
    print(f"Tables found: {len(tables)}")
    for t in tables:
        print("\n=== TABLE:", t["table_id"], "rows:", len(t["rows"]), "===")
        for row in t["rows"][:6]:
            print(row)

    driver.quit()


if __name__ == "__main__":
    main()