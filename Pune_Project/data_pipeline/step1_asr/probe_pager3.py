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
    parse_flat_cells,
)


def first_urban_desc(html):
    rows, _ = parse_flat_cells(html)
    if rows:
        return rows[0].get("survey_description", "")
    return None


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

    # wait for actual grid rows (same parser we use later)
    deadline = time.time() + 60
    while time.time() < deadline:
        rows, _ = parse_flat_cells(driver.page_source)
        if rows:
            break
        time.sleep(1)

    rows1, _ = parse_flat_cells(driver.page_source)
    desc1 = rows1[0]["survey_description"] if rows1 else None
    print(f"Page 1 rows={len(rows1)} first_desc={desc1!r}")

    anchors = driver.find_elements(By.XPATH, "//a[contains(@href,'Page$2')]")
    print(f"Page$2 anchors: {len(anchors)}")
    if not anchors:
        driver.quit()
        return

    a = anchors[0]
    print("Clicking:", a.get_attribute("href"))
    driver.execute_script("arguments[0].scrollIntoView({block:'center'});", a)
    time.sleep(0.5)
    a.click()

    # wait until first desc changes from page1 (postback completed)
    deadline = time.time() + 60
    desc2 = None
    rows2 = []
    while time.time() < deadline:
        rows2, _ = parse_flat_cells(driver.page_source)
        desc2 = rows2[0]["survey_description"] if rows2 else None
        if desc2 and desc2 != desc1:
            break
        time.sleep(1)

    print(f"After click rows={len(rows2)} first_desc={desc2!r}")
    print(f"Changed: {desc2 != desc1}")

    # print grid snippet
    src = driver.page_source
    idx = src.find("dg_Valuation2_0")
    if idx != -1:
        print("\n--- grid snippet ---")
        print(src[max(0, idx-300): idx+1200])

    driver.quit()


if __name__ == "__main__":
    main()