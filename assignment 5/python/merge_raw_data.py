import pandas as pd
import os
import json

base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw_data_dir = os.path.join(base_dir, "data", "raw")
processed_data_dir = os.path.join(base_dir, "data", "processed")

print("=" * 60)
print("MERGING RAW CSV FILES BY PLAYER NAME")
print("=" * 60)

# Load all main PL files (with header=1 to skip the category row)
print("\n1. Loading main PL files...")
pl_2324 = pd.read_csv(os.path.join(raw_data_dir, "PL_23-24 - Sheet1.csv"), header=1)
pl_2425 = pd.read_csv(os.path.join(raw_data_dir, "PL_24-45 - Sheet1.csv"), header=1)  # Note: file name is 24-45
pl_2526 = pd.read_csv(os.path.join(raw_data_dir, "PL_25-26 - Sheet1.csv"), header=1)

# Add season column
pl_2324['Season'] = '2023-24'
pl_2425['Season'] = '2024-25'
pl_2526['Season'] = '2025-26'

print(f"  PL_23-24: {len(pl_2324)} players, columns: {list(pl_2324.columns)}")
print(f"  PL_24-25: {len(pl_2425)} players, columns: {list(pl_2425.columns)}")
print(f"  PL_25-26: {len(pl_2526)} players, columns: {list(pl_2526.columns)}")

# Load passing stats
print("\n2. Loading passing stats files...")
passing_2324 = pd.read_csv(os.path.join(raw_data_dir, "Passing23-24 - Sheet1.csv"), header=1)
passing_2425 = pd.read_csv(os.path.join(raw_data_dir, "Passing24-25 - Sheet1.csv"), header=1)
passing_2526 = pd.read_csv(os.path.join(raw_data_dir, "Passing25-26 - Sheet1.csv"), header=1)

passing_2324['Season'] = '2023-24'
passing_2425['Season'] = '2024-25'
passing_2526['Season'] = '2025-26'

print(f"  Passing_23-24: {len(passing_2324)} players")
print(f"  Passing_24-25: {len(passing_2425)} players")
print(f"  Passing_25-26: {len(passing_2526)} players")

# Load defence stats (only 2024-25 and 2025-26)
print("\n3. Loading defence stats files...")
defence_2425 = pd.read_csv(os.path.join(raw_data_dir, "defence24-25 - Sheet1.csv"), header=1)
defence_2526 = pd.read_csv(os.path.join(raw_data_dir, "defence25-26 - Sheet1.csv"), header=1)

defence_2425['Season'] = '2024-25'
defence_2526['Season'] = '2025-26'

print(f"  Defence_24-25: {len(defence_2425)} players")
print(f"  Defence_25-26: {len(defence_2526)} players")

# Function to merge data by player name and season
def merge_season_data(pl_df, passing_df, defence_df=None):
    """Merge main PL, passing, and defence stats by player name"""
    
    # Standardize column names
    pl_df = pl_df.copy()
    passing_df = passing_df.copy()
    
    # Player column is typically 'Player' in all files
    player_col = 'Player'
    
    # Merge PL with Passing by player name
    merged = pl_df.merge(
        passing_df.drop(['Season', 'Rk', 'Nation', 'Pos', 'Squad', 'Age', 'Born'], axis=1, errors='ignore'),
        on=player_col,
        how='left',
        suffixes=('', '_passing')
    )
    
    # Merge with Defence if available
    if defence_df is not None:
        defence_df = defence_df.copy()
        merged = merged.merge(
            defence_df.drop(['Season', 'Rk', 'Nation', 'Pos', 'Squad', 'Age', 'Born'], axis=1, errors='ignore'),
            on=player_col,
            how='left',
            suffixes=('', '_defence')
        )
    
    # Remove duplicate columns
    merged = merged.loc[:, ~merged.columns.duplicated()]
    
    return merged

# Merge each season
print("\n4. Merging data by season...")
merged_2324 = merge_season_data(pl_2324, passing_2324)
print(f"  2023-24 merged: {len(merged_2324)} players, {len(merged_2324.columns)} columns")

merged_2425 = merge_season_data(pl_2425, passing_2425, defence_2425)
print(f"  2024-25 merged: {len(merged_2425)} players, {len(merged_2425.columns)} columns")

merged_2526 = merge_season_data(pl_2526, passing_2526, defence_2526)
print(f"  2025-26 merged: {len(merged_2526)} players, {len(merged_2526.columns)} columns")

# Combine all seasons
print("\n5. Combining all seasons...")
all_merged = pd.concat([merged_2324, merged_2425, merged_2526], ignore_index=True)
print(f"  Total records: {len(all_merged)}")
print(f"  Total columns: {len(all_merged.columns)}")

# Standardize column names
print("\n6. Standardizing column names...")
all_merged.columns = all_merged.columns.str.strip().str.lower().str.replace(' ', '_').str.replace('/', '_per_').str.replace('-', '_')
print(f"  Standardized columns: {list(all_merged.columns)[:20]}...")

# Save the merged file
output_file = os.path.join(processed_data_dir, "all_raw_merged.csv")
all_merged.to_csv(output_file, index=False)
print(f"\n✓ Saved merged data to {output_file}")

# Print sample
print("\n7. Sample of merged data:")
print(f"Columns: {list(all_merged.columns)}")
print(f"\nFirst row:\n{all_merged.iloc[0]}")

print("\n" + "=" * 60)
print("MERGE COMPLETE")
print("=" * 60)
