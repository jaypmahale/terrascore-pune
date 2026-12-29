from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "L3_Market" / "maharera" / "pincode_locality_map.csv"

# Core Pune urban pincodes -> primary localities/areas + zone/taluka
DATA = [
    ("411001", "Pune Camp, MG Road, Central", "Pune City", "Central"),
    ("411002", "Budhwar Peth, Raviwar Peth, Kasba", "Pune City", "Central"),
    ("411004", "Deccan, Erandwane, Karve Road", "Haveli", "Central"),
    ("411005", "Shivajinagar, Model Colony", "Haveli", "Central"),
    ("411007", "Aundh, Baner Road, Pashan", "Haveli", "West"),
    ("411008", "Pashan, Sus, Bavdhan", "Haveli", "West"),
    ("411014", "Kharadi, Viman Nagar, Wagholi", "Haveli", "East"),
    ("411015", "Vishrantwadi, Dhanori, Lohegaon", "Haveli", "East"),
    ("411016", "Kothrud, Karve Nagar", "Haveli", "West"),
    ("411017", "Pimpri, Chinchwad East", "Haveli", "PCMC"),
    ("411018", "Pimpri, Chinchwad", "Haveli", "PCMC"),
    ("411019", "Chinchwad, Nigdi", "Haveli", "PCMC"),
    ("411021", "Bavdhan, Chandani Chowk", "Mulshi", "West"),
    ("411027", "Sangvi, Pimple Nilakh", "Haveli", "PCMC"),
    ("411028", "Hadapsar, Magarpatta, Mundhwa", "Haveli", "East"),
    ("411029", "Hadapsar, Manjri", "Haveli", "East"),
    ("411033", "Punawale, Ravet, Tathawade", "Haveli", "PCMC"),
    ("411038", "Kothrud, Mahatma Society", "Haveli", "West"),
    ("411044", "Nigdi, Akurdi, Ravet", "Haveli", "PCMC"),
    ("411045", "Baner, Balewadi, Pashan", "Haveli", "West"),
    ("411046", "Katraj, Dhankawadi", "Haveli", "South"),
    ("411047", "Wagholi, Kharadi fringe", "Haveli", "East"),
    ("411048", "Kondhwa, Undri, NIBM", "Haveli", "South"),
    ("411052", "Sinhagad Road, Vadgaon", "Haveli", "South"),
    ("411057", "Hinjewadi, Wakad, Marunji", "Mulshi", "West"),
    ("411060", "Undri, Pisoli", "Haveli", "South"),
    ("411062", "Wagholi, Lohegaon", "Haveli", "East"),
    ("412101", "Dehu Road", "Haveli", "PCMC"),
    ("412105", "Talegaon Dabhade", "Maval", "North-West"),
    ("412106", "Lonavala", "Maval", "North-West"),
    ("412207", "Wagholi, Kesnand", "Haveli", "East"),
    ("412307", "Chakan, Talegaon", "Khed", "North"),
]

def main():
    df = pd.DataFrame(DATA, columns=["pincode", "primary_localities", "taluka", "zone"])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False, encoding="utf-8-sig")
    print(f"Wrote {len(df)} pincode mappings -> {OUT}")

if __name__ == "__main__":
    main()