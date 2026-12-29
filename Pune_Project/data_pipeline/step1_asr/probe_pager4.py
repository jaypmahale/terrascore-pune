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

    # wait for page 1 rows
    deadline = time.time() + 60
    while time.time() < deadline:
        rows, _ = parse_flat_cells(driver.page_source)
        if rows:
            break
        time.sleep(1)

    rows1, _ = parse_flat_cells(driver.page_source)
    print(f"Page1 rows={len(rows1)}")

    anchors = driver.find_elements(By.XPATH, "//a[contains(@href,'Page$2')]")
    print("Page$2 anchors:", len(anchors))
    if not anchors:
        driver.quit()
        return

    a = anchors[0]
    print("Clicking pager:", a.get_attribute("href"))
    driver.execute_script("arguments[0].scrollIntoView({block:'center'});", a)
    time.sleep(0.5)
    try:
        a.click()
    except Exception as e:
        print("a.click failed, trying JS click:", e)
        driver.execute_script("arguments[0].click();", a)

    # Wait a bit for postback to complete
    time.sleep(5)

    # check for alert
    try:
        alert = driver.switch_to.alert
        print("ALERT:", alert.text)
        alert.accept()
        time.sleep(2)
    except Exception:
        pass

    print("URL:", driver.current_url)
    print("TITLE:", driver.title)
    src = driver.page_source or ""
    print("page_source length:", len(src))
    print("Contains dg_Valuation2_0:", "dg_Valuation2_0" in src)
    print("Contains SurveyNo:", "SurveyNo" in src)
    print("Contains निवासी सदनिका:", "निवासी सदनिका" in src)

    # print body text
    try:
        body_text = driver.find_element(By.TAG_NAME, "body").text
        print("\n--- BODY TEXT (first 2000 chars) ---")
        print(body_text[:2000])
    except Exception as e:
        print("body text failed:", e)

    # print rows parsed
    rows2, rural2 = parse_flat_cells(src)
    print(f"\nPage2 parsed: urban={len(rows2)} rural={len(rural2)}")

    # print any tables with dg/Valuation ids
    print("\n--- Tables with dg/Valuation ids ---")
    for t in driver.find_elements(By.TAG_NAME, "table"):
        tid = t.get_attribute("id") or ""
        if "dg" in tid.lower() or "valuation" in tid.lower():
            print("TABLE id=", tid, "rows=", len(t.find_elements(By.TAG_NAME, "tr")))

    # Also test direct __doPostBack after reload if needed
    if len(rows2) == 0:
        print("\n--- Trying direct __doPostBack after reload ---")
        safe_get(driver, DEFAULT_URL)
        select_year(driver, "13")
        select_by_value_retry(driver, "ddlTaluka", "54")
        time.sleep(2)
        wait_for_village_options(driver)
        select_by_value_retry(driver, "ddlVillage", "213")
        time.sleep(2)
        trigger_search(driver)
        time.sleep(5)
        rows_r, _ = parse_flat_cells(driver.page_source)
        print("Rows after reload:", len(rows_r))

        driver.execute_script(
            "__doPostBack('ctl00$ContentPlaceHolder5$dg_Valuation2_0','Page$2')"
        )
        time.sleep(5)
        src2 = driver.page_source or ""
        print("After direct postback, dg present:", "dg_Valuation2_0" in src2)
        rows2b, _ = parse_flat_cells(src2)
        print("Rows after direct postback:", len(rows2b))
        try:
            print("Body snippet after direct postback:")
            print(driver.find_element(By.TAG_NAME, "body").text[:1000])
        except Exception as e:
            print("body snippet failed:", e)

    driver.quit()


if __name__ == "__main__":
    main()