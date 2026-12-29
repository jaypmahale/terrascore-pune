import argparse
import json
import time
from datetime import date
from pathlib import Path

from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait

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


def find_urban_select(driver):
    """Find the Select Urban Area dropdown and return its short name + options."""
    for s in driver.find_elements(By.TAG_NAME, "select"):
        name = s.get_attribute("name") or ""
        if any(k in name.lower() for k in ["urban", "area", "location", "peth"]):
            opts = []
            for o in s.find_elements(By.TAG_NAME, "option"):
                v = o.get_attribute("value")
                t = (o.get_attribute("textContent") or "").strip()
                if v in (None, "", "0"):
                    continue
                if "select" in t.lower():
                    continue
                opts.append({"value": v, "text": t})
            return name, opts
    return None, []


def dump_all_selects(driver):
    out = []
    for s in driver.find_elements(By.TAG_NAME, "select"):
        name = s.get_attribute("name") or ""
        opts = []
        for o in s.find_elements(By.TAG_NAME, "option"):
            v = o.get_attribute("value")
            t = (o.get_attribute("textContent") or "").strip()
            if v not in (None, "", "0") and "select" not in t.lower():
                opts.append((v, t))
        out.append({"name": name, "n_options": len(opts), "sample": opts[:5]})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--taluka", default="54")      # Haveli
    ap.add_argument("--village", default="49756")  # Pune City
    ap.add_argument("--out", default=r"..\..\L3_Market\asr\probe_pune_city_urban_raw.json")
    ap.add_argument("--no-headless", action="store_true")
    args = ap.parse_args()

    driver = make_driver(headless=not args.no_headless)
    driver.implicitly_wait(10)

    if not safe_get(driver, DEFAULT_URL):
        raise SystemExit("Could not load eASR page")

    select_year(driver, "13")

    select_by_value_retry(driver, "ddlTaluka", args.taluka)
    time.sleep(2.0)
    wait_for_village_options(driver)

    select_by_value_retry(driver, "ddlVillage", args.village)
    time.sleep(3.0)

    print("\n--- All selects after village selection ---")
    for s in dump_all_selects(driver):
        print(s)

    uname, uopts = find_urban_select(driver)
    print("\nUrban select:", uname)
    print(f"Urban options found: {len(uopts)}")
    for o in uopts[:30]:
        print(" ", o)

    if uname and uopts:
        short = uname.split("$")[-1]  # e.g. ddlUrbanArea
        first = uopts[0]
        print(f"\nSelecting first urban area: {first}")
        select_by_value_retry(driver, short, first["value"])
        time.sleep(2.5)

    print("\n--- Buttons/inputs on page ---")
    for el in driver.find_elements(By.XPATH, "//input|//button"):
        val = el.get_attribute("value") or el.text or ""
        typ = el.get_attribute("type") or el.tag_name
        name = el.get_attribute("name") or el.get_attribute("id") or ""
        if val or name:
            print(f"  <{typ}> name={name} value={val.strip()[:60]}")

    trigger_search(driver)

    # wait for a rate-bearing table, not just chrome tables
    deadline = time.time() + 60
    tables = []
    while time.time() < deadline:
        tables = parse_tables(driver.page_source)
        if any(("rate" in t["table_id"].lower() or "grid" in t["table_id"].lower() or "data" in t["table_id"].lower()) for t in tables):
            break
        if len(tables) > 2:
            break
        time.sleep(2.0)

    print(f"\nTables found: {len(tables)}")
    for t in tables:
        print("\n=== TABLE:", t["table_id"], "rows:", len(t["rows"]), "===")
        for r in t["rows"][:8]:
            print(r)

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps([{
        "district": "Pune",
        "taluka_value": args.taluka,
        "village_value": args.village,
        "urban_select_name": uname,
        "urban_option_selected": uopts[0] if uopts else None,
        "url": driver.current_url,
        "retrieved": date.today().isoformat(),
        "tables": tables,
    }], ensure_ascii=False, indent=2), encoding="utf-8")
    print("\nSaved to", out_path)
    driver.quit()


if __name__ == "__main__":
    main()