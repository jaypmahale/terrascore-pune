import time
from selenium.webdriver.common.by import By
from scrape_asr import (
    make_driver, safe_get, DEFAULT_URL, select_year,
    select_by_value_retry, wait_for_village_options,
    trigger_search, parse_flat_cells, wait_for_village_options,
)

def main():
    driver = make_driver(headless=True)
    driver.implicitly_wait(10)
    safe_get(driver, DEFAULT_URL)
    select_year(driver, "13")

    select_by_value_retry(driver, "ddlTaluka", "54")  # Haveli
    time.sleep(2)
    wait_for_village_options(driver)
    select_by_value_retry(driver, "ddlVillage", "213")  # Kothrud
    time.sleep(2)
    trigger_search(driver)

    # wait for page1 rows
    deadline = time.time() + 60
    while time.time() < deadline:
        rows, _ = parse_flat_cells(driver.page_source)
        if rows:
            break
        time.sleep(1)

    rows1, _ = parse_flat_cells(driver.page_source)
    print("Page1 rows:", len(rows1))
    if rows1:
        print("First:", rows1[0]["survey_description"])

    # Inspect form
    form_action = driver.execute_script("return document.forms[0].action")
    print("Form action:", form_action)
    print("Current URL:", driver.current_url)

    # Override form action to current URL to avoid frmMap redirect
    driver.execute_script(
        "document.forms[0].action = window.location.href;"
        "var et = document.querySelector('input[name=\"__EVENTTARGET\"]');"
        "var ea = document.querySelector('input[name=\"__EVENTARGUMENT\"]');"
        "if (et) et.value = 'ctl00$ContentPlaceHolder5$dg_Valuation2_0';"
        "if (ea) ea.value = 'Page$2';"
        "document.forms[0].submit();"
    )

    # wait for page load
    time.sleep(5)
    rows2, _ = parse_flat_cells(driver.page_source)
    print("Page2 rows:", len(rows2))
    if rows2:
        print("First:", rows2[0]["survey_description"])
    print("URL after submit:", driver.current_url)

    driver.quit()

if __name__ == "__main__":
    main()