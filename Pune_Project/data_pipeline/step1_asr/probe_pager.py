import json
import time
from selenium.webdriver.common.by import By

from scrape_asr import (
    make_driver,
    safe_get,
    DEFAULT_URL,
    select_year,
    select_by_value_retry,
    wait_for_village_options,
    trigger_search,
    wait_for_result_data,
    parse_flat_cells,
)


def main():
    driver = make_driver(headless=True)
    driver.implicitly_wait(10)

    safe_get(driver, DEFAULT_URL)
    select_year(driver, "13")

    select_by_value_retry(driver, "ddlTaluka", "54")
    time.sleep(2)
    wait_for_village_options(driver)

    select_by_value_retry(driver, "ddlVillage", "213")  # Kothrud
    time.sleep(2)
    trigger_search(driver)
    wait_for_result_data(driver)

    urban_before, rural_before = parse_flat_cells(driver.page_source)
    print(f"Rows before pager click: urban={len(urban_before)} rural={len(rural_before)}")

    print("\n--- Anchors with Page$ or numeric text ---")
    candidates = []
    for a in driver.find_elements(By.TAG_NAME, "a"):
        try:
            href = a.get_attribute("href") or ""
            onclick = a.get_attribute("onclick") or ""
            txt = (a.text or "").strip()
            if "Page$" in href or "Page$" in onclick or (txt.isdigit() and len(txt) <= 2):
                print("TEXT=", repr(txt))
                print("  HREF=", href)
                print("  ONCLICK=", onclick)
                candidates.append(a)
        except Exception:
            pass

    # Try clicking page 2
    clicked = False
    for a in candidates:
        try:
            href = a.get_attribute("href") or ""
            onclick = a.get_attribute("onclick") or ""
            txt = (a.text or "").strip()
            if "Page$2" in href or "Page$2" in onclick or txt == "2":
                driver.execute_script("arguments[0].scrollIntoView({block:'center'});", a)
                time.sleep(0.5)
                driver.execute_script("arguments[0].click();", a)
                clicked = True
                break
        except Exception as e:
            print("Click candidate failed:", e)

    print(f"\nClicked page 2: {clicked}")
    time.sleep(3)

    urban_after, rural_after = parse_flat_cells(driver.page_source)
    print(f"Rows after pager click: urban={len(urban_after)} rural={len(rural_after)}")

    src = driver.page_source
    idx = src.find("Page$2")
    if idx != -1:
        print("\n--- Snippet around Page$2 ---")
        print(src[max(0, idx - 600): idx + 600])

    driver.quit()


if __name__ == "__main__":
    main()