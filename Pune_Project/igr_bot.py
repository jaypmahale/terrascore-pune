from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service
from webdriver_manager.chrome import ChromeDriverManager
import pandas as pd
import time

print("Starting Browser...")
# Setup Chrome
options = webdriver.ChromeOptions()
options.add_experimental_option('excludeSwitches', ['enable-logging'])
driver = webdriver.Chrome(service=Service(ChromeDriverManager().install()), options=options)

# Open the IGR Portal
driver.get("https://freesearchigrservice.maharashtra.gov.in/")
driver.maximize_window()

print("\n--- ACTION REQUIRED ---")
print("1. On the website, select Region: Rest of Maharashtra.")
print("2. Select Search Type: Search by Property Details.")
print("3. Select District: Pune, Taluka: Haveli, Village: Dhanori.")
print("4. Enter Year: 2024.")
print("5. TYPE THE CAPTCHA CODE in the browser.")
print("6. Click the 'Search' button.")
print("7. WAIT for the results table to appear on the screen.")
print("\nOnce the table is visible in the browser, come back to this black terminal window and press Enter.")

input("\nPress Enter here to scrape the table...")

try:
    print("Scraping the results table...")
    # Find the table rows
    rows = driver.find_elements(By.XPATH, "//table[contains(@id, 'GridView')]//tr")
    
    data = []
    for row in rows[1:]: # Skip header row
        cols = row.find_elements(By.TAG_NAME, "td")
        if len(cols) >= 4:
            # Typical columns: Sr No, Doc No, Reg Date, Property Details
            sr_no = cols[0].text
            doc_no = cols[1].text
            reg_date = cols[2].text
            prop_details = cols[3].text
            
            data.append({
                "Sr_No": sr_no,
                "Document_No": doc_no,
                "Registration_Date": reg_date,
                "Property_Details": prop_details
            })
            
    if data:
        df = pd.DataFrame(data)
        df.to_csv("L3_Market/igr_scraped_dhanori_2024.csv", index=False)
        print(f"\nSUCCESS! Scraped {len(data)} records and saved to L3_Market/igr_scraped_dhanori_2024.csv")
        print(df.head())
    else:
        print("Could not find any data in the table. Make sure the search results are fully loaded on the screen.")

except Exception as e:
    print(f"Error during scraping: {e}")

print("\nThe browser will remain open for 30 seconds so you can verify the data.")
time.sleep(30)
driver.quit()