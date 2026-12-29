import time
from scrape_asr import (
    make_driver, safe_get, DEFAULT_URL, select_year,
    select_by_value_retry, wait_for_village_options, get_select_options
)

def main():
    driver = make_driver(headless=True)
    driver.implicitly_wait(10)
    safe_get(driver, DEFAULT_URL)
    select_year(driver, "13")

    # Haveli taluka = 54; adjust if needed
    select_by_value_retry(driver, "ddlTaluka", "54")
    time.sleep(2)
    wait_for_village_options(driver)

    opts = get_select_options(driver, "ddlVillage")
    print(f"Haveli villages found: {len(opts)}")

    keys = [
        "pune", "kothrud", "baner", "wakad", "kharadi", "hinjewadi",
        "pimpri", "chinchwad", "hadapsar", "viman", "magarpatta",
        "aundh", "shivajinagar", "deccan", "yerwada", "kalyani"
    ]
    print("\nLikely urban matches:")
    for o in opts:
        if any(k in o["text"].lower() for k in keys):
            print(o)

    print("\nFirst 40 villages:")
    for o in opts[:40]:
        print(o)

    print("\nLast 40 villages:")
    for o in opts[-40:]:
        print(o)

    driver.quit()

if __name__ == "__main__":
    main()