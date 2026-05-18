import pandas as pd
import numpy as np
import os

base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
processed_data_dir = os.path.join(base_dir, "data", "processed")

print("=" * 60)
print("CREATING CLEANED DATASET WITH ALL STATS")
print("=" * 60)

# Load the merged data
print("\n1. Loading merged data...")
df = pd.read_csv(os.path.join(processed_data_dir, "all_raw_merged.csv"))
print(f"  Total records: {len(df)}")
print(f"  Columns: {len(df.columns)}")

# Convert 'min' to numeric (handle commas if present)
df['min'] = pd.to_numeric(df['min'].astype(str).str.replace(',', ''), errors='coerce')

# Filter: minutes >= 900
print("\n2. Filtering by minutes >= 900...")
df = df[df['min'] >= 900].reset_index(drop=True)
print(f"  Records after filter: {len(df)}")

# Standardize column names for ease
df.columns = df.columns.str.lower().str.strip()

# Create per-90 stats from available data
print("\n3. Computing per-90 stats...")

# Minutes played
df['minutes'] = df['min'].fillna(0).astype(int)

# Goals and assists per 90
df['goals_per90'] = np.where(df['gls'].notna() & (df['90s'] > 0), 
                              (df['gls'] / df['90s']).round(3), 0)
df['assists_per90'] = np.where(df['ast'].notna() & (df['90s'] > 0), 
                                (df['ast'] / df['90s']).round(3), 0)

# Expected stats per 90
df['xg_per90'] = np.where(df['xg'].notna() & (df['90s'] > 0), 
                           (df['xg'] / df['90s']).round(3), 0)
df['xa_per90'] = np.where(df['xag'].notna() & (df['90s'] > 0), 
                           (df['xag'] / df['90s']).round(3), 0)

# Progressive stats per 90
df['prgp_per90'] = np.where(df['prgp'].notna() & (df['90s'] > 0), 
                             (df['prgp'] / df['90s']).round(3), 0)
df['prgc_per90'] = np.where(df['prgc'].notna() & (df['90s'] > 0), 
                             (df['prgc'] / df['90s']).round(3), 0)

# Passes per 90
df['cmp_per90'] = np.where(df['cmp'].notna() & (df['90s'] > 0), 
                            (df['cmp'] / df['90s']).round(3), 0)

# Tackles per 90
df['tkl_per90'] = np.where(df['tkl'].notna() & (df['90s'] > 0), 
                            (df['tkl'] / df['90s']).round(3), 0)

# Interceptions per 90
df['int_per90'] = np.where(df['int'].notna() & (df['90s'] > 0), 
                            (df['int'] / df['90s']).round(3), 0)

# Blocks per 90
df['blocks_per90'] = np.where(df['blocks'].notna() & (df['90s'] > 0), 
                               (df['blocks'] / df['90s']).round(3), 0)

# Pass completion %
df['pass_completion'] = df['cmp%'].fillna(0).round(1)

# Season (fix the 24-45 typo to 2024-25)
df['season'] = df['season'].str.replace('2024-45', '2024-25')

print("  ✓ Per-90 stats computed")

# Select key columns for output
key_columns = [
    'player', 'season', 'pos', 'squad', 'age', 'minutes',
    'goals_per90', 'assists_per90', 'xg_per90', 'xa_per90',
    'prgp_per90', 'prgc_per90', 'cmp_per90',
    'tkl_per90', 'int_per90', 'blocks_per90', 'pass_completion',
    '90s', 'gls', 'ast', 'xg', 'xag', 'prgp', 'prgc', 
    'cmp', 'tkl', 'int', 'blocks'
]

# Keep only available columns
available_columns = [col for col in key_columns if col in df.columns]
df_clean = df[available_columns].copy()

# Rename columns to be more readable
df_clean.columns = df_clean.columns.str.replace('pos', 'position').str.replace('cmp', 'passes')

# Fill NaN values with 0 for stats
stat_columns = [col for col in df_clean.columns if 'per90' in col or col in ['goals_per90', 'assists_per90']]
for col in stat_columns:
    df_clean[col] = df_clean[col].fillna(0)

print(f"\n4. Output dataset:")
print(f"  Total records: {len(df_clean)}")
print(f"  Columns: {len(df_clean.columns)}")
print(f"  Seasons: {sorted(df_clean['season'].unique())}")

# Show breakdown by season
print(f"\n  Records by season:")
for season in sorted(df_clean['season'].unique()):
    count = len(df_clean[df_clean['season'] == season])
    print(f"    {season}: {count}")

# Show breakdown by position
print(f"\n  Records by position:")
for pos in sorted(df_clean['position'].unique()):
    count = len(df_clean[df_clean['position'] == pos])
    print(f"    {pos}: {count}")

# Save
output_file = os.path.join(processed_data_dir, "player_stats_all.csv")
df_clean.to_csv(output_file, index=False)
print(f"\n✓ Saved to {output_file}")

# Show sample
print(f"\n5. Sample record:")
sample = df_clean.iloc[0]
print(f"  Player: {sample['player']} ({sample['season']})")
print(f"  Position: {sample['position']}, Squad: {sample['squad']}, Age: {sample['age']}")
print(f"  Minutes: {sample['minutes']}")
print(f"  Goals/90: {sample['goals_per90']}, Assists/90: {sample['assists_per90']}")
print(f"  xG/90: {sample['xg_per90']}, xA/90: {sample['xa_per90']}")
print(f"  Progressive Pass/90: {sample['prgp_per90']}, Progressive Carry/90: {sample['prgc_per90']}")
print(f"  Tackles/90: {sample['tkl_per90']}, Interceptions/90: {sample['int_per90']}")

print("\n" + "=" * 60)
print("DATASET CREATION COMPLETE")
print("=" * 60)
