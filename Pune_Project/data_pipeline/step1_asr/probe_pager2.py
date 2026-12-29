import re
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
    print(f"Page 1 rows: urban={len(urban_before)} rural={len(rural_before)}")

    # Find page 2 link by href
    anchors = driver.find_elements(By.XPATH, "//a[contains(@href,'Page$2')]")
    print(f"Anchors with Page$2: {len(anchors)}")
    if not anchors:
        print("No Page$2 anchor found")
        driver.quit()
        return

    a = anchors[0]
    href = a.get_attribute("href")
    print("Pager href:", href)

    # Try native click first
    try:
        driver.execute_script("arguments[0].scrollIntoView({block:'center'});", a)
        time.sleep(0.5)
        a.click()
        print("Clicked via a.click()")
    except Exception as e:
        print("a.click() failed:", e)
        m = re.search(r"__doPostBack\('([^']+)','([^']+)'\)", href)
        if m:
            target, arg = m.group(1), m.group(2)
            print("Fallback __doPostBack:", target, arg)
            driver.execute_script(f"__doPostBack('{target}', '{arg}')")

    # Wait up to 20s for grid to show SurveyNo or dg grid
    start = time.time()
    found = False
    while time.time() - start < 20:
        src = driver.page_source or ""
        if "SurveyNo" in src or "dg_Valuation2_0" in src:
            found = True
            break
        time.sleep(0.5)

    print(f"After wait: found={found}, elapsed={time.time()-start:.1f}s")

    src = driver.page_source or ""
    print("Contains 'SurveyNo':", "SurveyNo" in src)
    print("Contains 'surveyno' lower:", "surveyno" in src.lower())
    print("Contains 'dg_Valuation2_0':", "dg_Valuation2_0" in src)

    urban_after, rural_after = parse_flat_cells(src)
    print(f"Page 2 parsed: urban={len(urban_after)} rural={len(rural_after)}")

    idx = src.find("SurveyNo")
    if idx == -1:
        idx = src.lower().find("surveyno")
    if idx != -1:
        print("Snippet around SurveyNo:", src[max(0, idx-200):idx+500])
    else:
        print("No SurveyNo in source after postback. Length:", len(src))
        gid = src.find("dg_Valuation2_0")
        if gid != -1:
            print("Snippet around dg_Valuation2_0:", src[max(0, gid-300):gid+700])

    driver.quit()


if __name__ == "__main__":
    main()