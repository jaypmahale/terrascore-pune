import argparse
import json
import random
import time
from datetime import date
from pathlib import Path

from bs4 import BeautifulSoup
from selenium import webdriver
from selenium.common.exceptions import (
    InvalidSessionIdException,
    StaleElementReferenceException,
    TimeoutException,
    WebDriverException,
)
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait

DEFAULT_URL = (
    "https://igreval.maharashtra.gov.in/eASR2.0/"
    "eASRCommon.aspx?hDistName=Pune"
)


def make_driver(headless=True):
    opts = webdriver.ChromeOptions()
    if headless:
        opts.add_argument("--headless=new")
    opts.add_argument("--disable-gpu")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--memory-pressure-off")
    opts.add_argument("--window-size=1400,1000")
    opts.add_argument("--disable-features=NetworkChangeNotifier")
    opts.add_argument("--no-proxy-server")
    opts.add_argument("--disable-background-networking")
    return webdriver.Chrome(options=opts)


def driver_alive(driver):
    if driver is None:
        return False
    try:
        _ = driver.window_handles
        driver.execute_script("return 1")
        return True
    except Exception:
        return False


def close_driver(driver):
    try:
        if driver is not None:
            driver.quit()
    except Exception:
        pass


def is_session_error(e):
    msg = str(e).lower()
    return isinstance(e, InvalidSessionIdException) or "invalid session id" in msg


def is_error_page(driver):
    try:
        src = (driver.page_source or "").lower()
        return "err_network_changed" in src or "a network change was detected" in src
    except Exception:
        return False


def safe_get(driver, url, retries=5, wait=4):
    for attempt in range(1, retries + 1):
        try:
            driver.get(url)
        except Exception as e:
            if is_session_error(e):
                raise
            print(f"safe_get attempt {attempt} failed: {e}")
        time.sleep(0.8)
        if not is_error_page(driver):
            return True
        print(f"ERR_NETWORK_CHANGED (attempt {attempt}/{retries}); retrying...")
        time.sleep(wait)
    return False


def wait_select(driver, name_part, timeout=30):
    return WebDriverWait(driver, timeout).until(
        lambda d: d.find_element(By.CSS_SELECTOR, f"select[name*='{name_part}']")
    )


def get_select_options(driver, name_part, timeout=30):
    sel = wait_select(driver, name_part, timeout)
    out = []
    for o in sel.find_elements(By.TAG_NAME, "option"):
        val = o.get_attribute("value")
        txt = (o.get_attribute("textContent") or o.text or "").strip()
        if val in (None, "", "0"):
            continue
        low = txt.lower()
        if "select taluka" in low or "select village" in low or "select urban" in low:
            continue
        out.append({"value": val, "text": txt})
    return out


def instant_select_options(driver, name_part):
    """Read options instantly from DOM without WebDriverWait timeout."""
    try:
        sel = driver.find_element(By.CSS_SELECTOR, f"select[name*='{name_part}']")
        out = []
        for o in sel.find_elements(By.TAG_NAME, "option"):
            val = o.get_attribute("value")
            txt = (o.get_attribute("textContent") or o.text or "").strip()
            if val in (None, "", "0"):
                continue
            low = txt.lower()
            if "select taluka" in low or "select village" in low or "select urban" in low:
                continue
            out.append({"value": val, "text": txt})
        return out
    except Exception:
        return []


def select_year(driver, year_value="13", timeout=30):
    try:
        sel_el = wait_select(driver, "ddlYear", timeout)
        Select(sel_el).select_by_value(year_value)
        time.sleep(0.6)
    except Exception as e:
        if is_session_error(e):
            raise
        print(f"Year select skipped: {e}")


def select_by_value_retry(driver, name_part, value, tries=3, pause=0.6):
    last_err = None
    for _ in range(tries):
        try:
            sel_el = wait_select(driver, name_part, 25)
            Select(sel_el).select_by_value(value)
            return
        except (StaleElementReferenceException, TimeoutException, WebDriverException) as e:
            last_err = e
            if is_session_error(e):
                raise
            time.sleep(pause)
    raise RuntimeError(f"Could not select {name_part}={value}: {last_err}")


def ensure_taluka_selected(driver, taluka_value):
    try:
        sel_el = wait_select(driver, "ddlTaluka", 15)
        sel = Select(sel_el)
        if sel.first_selected_option.get_attribute("value") == taluka_value:
            return
    except Exception:
        pass
    select_by_value_retry(driver, "ddlTaluka", taluka_value, pause=0.8)
    time.sleep(0.8)


def wait_for_village_options(driver, timeout=45):
    def _has(d):
        try:
            sel = d.find_element(By.CSS_SELECTOR, "select[name*='ddlVillage']")
            for o in sel.find_elements(By.TAG_NAME, "option"):
                val = o.get_attribute("value")
                txt = (o.get_attribute("textContent") or o.text or "").strip()
                if val not in (None, "", "0") and "select village" not in txt.lower():
                    return True
        except Exception:
            return False
        return False

    WebDriverWait(driver, timeout).until(_has)


def trigger_search(driver):
    xpaths = [
        "//input[contains(@value,'Search') or contains(@value,'Submit') or contains(@value,'Show')]",
        "//button[contains(.,'Search') or contains(.,'Submit') or contains(.,'Show')]",
        "//a[contains(.,'Search') or contains(.,'Submit') or contains(.,'Show')]",
    ]
    for xp in xpaths:
        els = driver.find_elements(By.XPATH, xp)
        if els:
            try:
                els[0].click()
                time.sleep(0.6)
                return True
            except Exception:
                pass
    return False


def parse_flat_cells(html):
    """
    Parse eASR 2.0 HTML by scanning td/th cells in document order.
    Urban pattern (8 cells):
      'SurveyNo', desc, open_land, residential_flat, office, shop, industrial, unit
    Rural pattern (4 cells):
      assessment_type, assessment_range, rate, unit
    """
    soup = BeautifulSoup(html, "lxml")
    cells = [c.get_text(" ", strip=True) for c in soup.find_all(["td", "th"])]

    urban_rows = []
    rural_rows = []
    i = 0
    n = len(cells)

    while i < n:
        c = cells[i].strip()
        low = c.lower()

        # Urban row
        if low == "surveyno" and i + 7 < n:
            desc = cells[i + 1]
            open_land = cells[i + 2]
            res_flat = cells[i + 3]
            office = cells[i + 4]
            shop = cells[i + 5]
            industrial = cells[i + 6]
            unit = cells[i + 7]
            if any(ch.isdigit() for ch in res_flat):
                urban_rows.append({
                    "survey_description": desc,
                    "open_land_rate": open_land,
                    "residential_flat_rate": res_flat,
                    "office_rate": office,
                    "shop_rate": shop,
                    "industrial_rate": industrial,
                    "unit": unit,
                })
            i += 8
            continue

        # Rural row: type + range + numeric rate + unit
        if i + 3 < n:
            rng = cells[i + 1]
            rate = cells[i + 2]
            unit = cells[i + 3]
            is_rural_type = any(
                k in c for k in ("शेत जमिन", "शेती", "जिरायत", "ऊस", "बागायत", "पिक")
            ) or ("agricultural" in low or "sugarcane" in low or "dry" in low)
            unit_ok = any(u in unit for u in ("हेक्टर", "Hectare", "एकर", "Acre"))
            if is_rural_type and unit_ok and any(ch.isdigit() for ch in rate):
                rural_rows.append({
                    "assessment_type": c,
                    "assessment_range": rng,
                    "rate_inr": rate,
                    "unit": unit,
                })
                i += 4
                continue

        i += 1

    return urban_rows, rural_rows


def wait_for_parsed_rows(driver, timeout=25):
    deadline = time.time() + timeout
    last = ([], [])
    while time.time() < deadline:
        try:
            urban, rural = parse_flat_cells(driver.page_source)
            last = (urban, rural)
        except Exception as e:
            if is_session_error(e):
                raise
            time.sleep(0.5)
            continue
        if urban or rural:
            return urban, rural
        time.sleep(0.5)
    return last


def create_ready_driver(headless, url, year, taluka_value=None):
    driver = make_driver(headless=headless)
    driver.implicitly_wait(8)
    if not safe_get(driver, url):
        raise RuntimeError("Could not load eASR page")
    select_year(driver, year)
    if taluka_value:
        select_by_value_retry(driver, "ddlTaluka", taluka_value, pause=0.8)
        time.sleep(0.8)
        wait_for_village_options(driver)
    return driver


def reset_to_taluka(driver, year, taluka_value, headless, url):
    if not driver_alive(driver):
        close_driver(driver)
        return create_ready_driver(headless, url, year, taluka_value)
    safe_get(driver, url)
    select_year(driver, year)
    select_by_value_retry(driver, "ddlTaluka", taluka_value, pause=0.8)
    time.sleep(0.8)
    wait_for_village_options(driver)
    return driver


def scrape_village(driver, year, taluka, village, urban=None):
    # Taluka should already be selected by outer loop; ensure without redundant postback
    ensure_taluka_selected(driver, taluka["value"])
    wait_for_village_options(driver)

    select_by_value_retry(driver, "ddlVillage", village["value"], pause=0.6)
    time.sleep(0.5)

    urban_area = None
    if urban is not None:
        select_by_value_retry(driver, "ddlUrbanLoc", urban["value"], pause=0.5)
        time.sleep(0.4)
        urban_area = urban["text"]

    trigger_search(driver)
    urban_rows, rural_rows = wait_for_parsed_rows(driver, timeout=25)

    return {
        "district": "Pune",
        "taluka": taluka["text"],
        "taluka_value": taluka["value"],
        "village": village["text"],
        "village_value": village["value"],
        "urban_area": urban_area,
        "urban_value": urban["value"] if urban else None,
        "retrieved": date.today().isoformat(),
        "url": driver.current_url,
        "urban_rows": urban_rows,
        "rural_rows": rural_rows,
    }


def load_existing(path):
    if not Path(path).exists():
        return []
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except Exception:
        return []


def save_json(path, data):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=r"..\..\L3_Market\asr\raw")
    ap.add_argument("--taluka", default=None)
    ap.add_argument("--village", default=None)
    ap.add_argument("--urban", default=None)
    ap.add_argument("--max-villages", type=int, default=0)
    ap.add_argument("--no-headless", action="store_true")
    ap.add_argument("--year", default="13")
    ap.add_argument("--url", default=DEFAULT_URL)
    ap.add_argument("--resume", action="store_true")
    ap.add_argument("--overwrite", action="store_true")
    args = ap.parse_args()

    headless = not args.no_headless
    driver = None

    try:
        driver = create_ready_driver(headless, args.url, args.year)

        taluka_opts = get_select_options(driver, "ddlTaluka")
        if args.taluka:
            taluka_opts = [t for t in taluka_opts if t["value"] == args.taluka]

        print(f"Talukas to process: {len(taluka_opts)}")

        for to in taluka_opts:
            print(f"\n=== Taluka: {to['text']} ({to['value']}) ===")
            if not driver_alive(driver):
                driver = create_ready_driver(headless, args.url, args.year, to["value"])
            else:
                ensure_taluka_selected(driver, to["value"])
                wait_for_village_options(driver)

            village_opts = get_select_options(driver, "ddlVillage")
            if args.village:
                village_opts = [v for v in village_opts if v["value"] == args.village]
            if args.max_villages:
                village_opts = village_opts[: args.max_villages]

            out_path = Path(args.out_dir) / f"asr_taluka_{to['value']}.json"
            records = [] if args.overwrite else load_existing(out_path)
            existing_keys = {
                (r.get("taluka_value"), r.get("village_value"), r.get("urban_value"))
                for r in records
            }

            consecutive_failures = 0

            for vo in village_opts:
                print(f"\n  Village: {vo['text']} ({vo['value']})")

                if not driver_alive(driver):
                    print("    Chrome session died; restarting...")
                    driver = create_ready_driver(headless, args.url, args.year, to["value"])

                try:
                    ensure_taluka_selected(driver, to["value"])
                    select_by_value_retry(driver, "ddlVillage", vo["value"], pause=0.6)
                    time.sleep(0.5)
                    # instant check for urban dropdown options (no 3s wait)
                    urban_opts = instant_select_options(driver, "ddlUrbanLoc")
                except Exception as e:
                    if is_session_error(e):
                        print("    Session died; restarting...")
                        driver = create_ready_driver(headless, args.url, args.year, to["value"])
                        continue
                    print(f"    village select failed ({e}); resetting...")
                    try:
                        driver = reset_to_taluka(driver, args.year, to["value"], headless, args.url)
                        select_by_value_retry(driver, "ddlVillage", vo["value"], pause=0.6)
                        time.sleep(0.5)
                        urban_opts = instant_select_options(driver, "ddlUrbanLoc")
                    except Exception as e2:
                        print(f"    Reset/retry failed: {e2}")
                        consecutive_failures += 1
                        if consecutive_failures >= 5:
                            print("    5 consecutive failures; stopping.")
                            break
                        continue

                if args.urban:
                    urban_opts = [u for u in urban_opts if u["value"] == args.urban]

                targets = urban_opts if urban_opts else [None]

                for uo in targets:
                    key = (to["value"], vo["value"], uo["value"] if uo else None)
                    if args.resume and key in existing_keys:
                        print(f"    skip existing {key}")
                        continue

                    success = False
                    for attempt in range(2):
                        try:
                            if not driver_alive(driver):
                                driver = create_ready_driver(headless, args.url, args.year, to["value"])
                            rec = scrape_village(driver, args.year, to, vo, uo)
                            records.append(rec)
                            existing_keys.add(key)
                            save_json(out_path, records)
                            print(
                                f"    saved urban_rows={len(rec['urban_rows'])} "
                                f"rural_rows={len(rec['rural_rows'])} -> {out_path}"
                            )
                            consecutive_failures = 0
                            success = True
                            break
                        except Exception as e:
                            if is_session_error(e) or not driver_alive(driver):
                                print(f"    session died during scrape; restarting (attempt {attempt+1})...")
                                close_driver(driver)
                                driver = create_ready_driver(headless, args.url, args.year, to["value"])
                                continue
                            else:
                                print(f"    scrape failed for {key}: {e}")
                                try:
                                    driver = reset_to_taluka(driver, args.year, to["value"], headless, args.url)
                                except Exception:
                                    driver = create_ready_driver(headless, args.url, args.year, to["value"])
                                break

                    if not success:
                        consecutive_failures += 1
                        if consecutive_failures >= 5:
                            print("    5 consecutive failures; stopping.")
                            break

                if consecutive_failures >= 5:
                    break

            if consecutive_failures >= 5:
                print("Stopped due to 5 consecutive failures. Re-run with --resume to continue.")
                break

    finally:
        close_driver(driver)
        print("\nDone.")


if __name__ == "__main__":
    main()