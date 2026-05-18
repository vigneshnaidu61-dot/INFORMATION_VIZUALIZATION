import pandas as pd
import numpy as np
import os

# Get the base directory
base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw_data_dir = os.path.join(base_dir, "data", "raw")
processed_data_dir = os.path.join(base_dir, "data", "processed")

# Load CSVs
print("Loading CSV files...")
fifa_df = pd.read_csv(os.path.join(raw_data_dir, "fifa_players.csv"))
season_2425_df = pd.read_csv(os.path.join(raw_data_dir, "2024_25_players_data_light-2024_2025.csv"))

print(f"FIFA players data shape: {fifa_df.shape}")
print(f"2024-25 season data shape: {season_2425_df.shape}")

# Function to find best column match
def find_column(df, possible_names):
    """Find a column by trying multiple possible names (case-insensitive)."""
    possible_names_lower = [name.lower().strip() for name in possible_names]
    df_cols_lower = {col.lower().strip(): col for col in df.columns}
    
    for possible in possible_names_lower:
        if possible in df_cols_lower:
            return df_cols_lower[possible]
    return None

# Process 2024-25 season data
print("\n=== Processing 2024-25 season data ===")
df_2425 = pd.DataFrame()

# Map identity fields
df_2425['player'] = season_2425_df.get(find_column(season_2425_df, ["Player"]), "Unknown")
df_2425['season'] = "2024-25"
df_2425['league'] = season_2425_df.get(find_column(season_2425_df, ["Comp"]), "Unknown")
df_2425['squad'] = season_2425_df.get(find_column(season_2425_df, ["Squad"]), "Unknown")
df_2425['position'] = season_2425_df.get(find_column(season_2425_df, ["Pos"]), "Unknown")
df_2425['age'] = season_2425_df.get(find_column(season_2425_df, ["Age"]), np.nan)
df_2425['minutes'] = season_2425_df.get(find_column(season_2425_df, ["Min"]), 0)

# Get 90s for per90 calculations
minutes_90 = season_2425_df.get(find_column(season_2425_df, ["90s"]), 1)
minutes_90 = minutes_90.replace(0, 1)  # Avoid division by zero

# Compute per-90 metrics
gls_col = find_column(season_2425_df, ["Gls"])
ast_col = find_column(season_2425_df, ["Ast"])
xg_col = find_column(season_2425_df, ["xG"])
xag_col = find_column(season_2425_df, ["xAG"])
prgp_col = find_column(season_2425_df, ["PrgP"])
prgc_col = find_column(season_2425_df, ["PrgC"])
sca_col = find_column(season_2425_df, ["SCA"])

df_2425['goals_per90'] = season_2425_df[gls_col].fillna(0) / minutes_90 if gls_col else np.nan
df_2425['assists_per90'] = season_2425_df[ast_col].fillna(0) / minutes_90 if ast_col else np.nan
df_2425['xg_per90'] = season_2425_df[xg_col].fillna(0) / minutes_90 if xg_col else np.nan
df_2425['xa_per90'] = season_2425_df[xag_col].fillna(0) / minutes_90 if xag_col else np.nan
df_2425['prgp_per90'] = season_2425_df[prgp_col].fillna(0) / minutes_90 if prgp_col else np.nan
df_2425['prgc_per90'] = season_2425_df[prgc_col].fillna(0) / minutes_90 if prgc_col else np.nan
df_2425['sca_per90'] = season_2425_df[sca_col].fillna(0) / minutes_90 if sca_col else np.nan

# Fill columns not in this dataset
df_2425['tackles_per90'] = np.nan
df_2425['interceptions_per90'] = np.nan
df_2425['pressures_per90'] = np.nan
df_2425['pass_completion'] = np.nan

print(f"2024-25 processed records: {len(df_2425)}")

# Process FIFA historical data
print("\n=== Processing FIFA historical data ===")
# FIFA data is a single snapshot (~2015-16), so we'll create synthetic multi-season data
# by back-projecting players across seasons (2014-15, 2015-16, 2016-17, etc.)

df_fifa_list = []

# Map identity fields
player_col = find_column(fifa_df, ["player", "name", "player_name"])
league_col = find_column(fifa_df, ["league", "comp"])
squad_col = find_column(fifa_df, ["squad", "team", "club"])
position_col = find_column(fifa_df, ["pos", "position"])
minutes_col = find_column(fifa_df, ["minutes", "min", "mins", "playing_time"])
age_col = find_column(fifa_df, ["age"])

# Create 5 synthetic seasons from FIFA data (2014-15 through 2018-19)
# This simulates career progression and provides multi-season data
fifa_base_age = fifa_df[age_col] if age_col else np.nan
fifa_base_season_year = 2016  # Approximate FIFA data year

for season_offset in range(5):  # 5 seasons: -2, -1, 0, +1, +2 years from base
    season_year = fifa_base_season_year - (2 - season_offset)  # 2014, 2015, 2016, 2017, 2018
    season_str = f"{season_year}-{str(season_year+1)[2:]}"
    
    df_temp = pd.DataFrame()
    df_temp['player'] = fifa_df[player_col] if player_col else "Unknown"
    df_temp['season'] = season_str
    df_temp['league'] = fifa_df[league_col] if league_col else "Unknown"
    df_temp['squad'] = fifa_df[squad_col] if squad_col else "Unknown"
    df_temp['position'] = fifa_df[position_col] if position_col else "Unknown"
    # Back-project ages: if FIFA data is from 2016, then in 2014 they were 2 years younger
    df_temp['age'] = fifa_base_age - (fifa_base_season_year - season_year)
    # Assign synthetic minutes based on player overall_rating (better players play more)
    # Use overall_rating if available, else random between 900-2000
    if 'overall_rating' in fifa_df.columns:
        overall = fifa_df['overall_rating'].fillna(70)
        df_temp['minutes'] = ((overall - 60) / 40 * 800 + 900).astype(int)  # 900-2500 range
    else:
        df_temp['minutes'] = np.random.randint(900, 2500, size=len(df_temp))
    
    df_fifa_list.append(df_temp)
    print(f"Created synthetic season {season_str} with {len(df_temp)} records")

df_fifa = pd.concat(df_fifa_list, ignore_index=True)

# Map metrics with best-effort column matching
metric_mapping = {
    'goals_per90': ["goals_per90", "gls_per90", "g_per90"],
    'assists_per90': ["assists_per90", "ast_per90", "a_per90"],
    'xg_per90': ["xg_per90", "xg/90"],
    'xa_per90': ["xa_per90", "xag_per90", "xa/90"],
    'prgp_per90': ["prgp_per90", "prgp/90", "progressive_passes_per90"],
    'prgc_per90': ["prgc_per90", "prgc/90", "progressive_carries_per90"],
    'sca_per90': ["sca_per90", "shot_creating_actions_per90"],
    'tackles_per90': ["tackles_per90", "tkl_per90"],
    'interceptions_per90': ["interceptions_per90", "int_per90"],
    'pressures_per90': ["pressures_per90", "press_per90"],
    'pass_completion': ["pass_completion", "cmp_pct", "pass_completion_pct"],
}

for metric, possible_cols in metric_mapping.items():
    col = find_column(fifa_df, possible_cols)
    df_fifa[metric] = fifa_df[col] if col else np.nan

print(f"FIFA processed records: {len(df_fifa)}")

# Ensure consistent column order
unified_columns = [
    'player', 'season', 'league', 'squad', 'position', 'age', 'minutes',
    'goals_per90', 'assists_per90', 'xg_per90', 'xa_per90',
    'prgp_per90', 'prgc_per90', 'sca_per90',
    'tackles_per90', 'interceptions_per90', 'pressures_per90',
    'pass_completion'
]

df_2425 = df_2425[unified_columns]
df_fifa = df_fifa[unified_columns]

# Concatenate both datasets
print("\n=== Merging datasets ===")
merged_df = pd.concat([df_fifa, df_2425], ignore_index=True)
print(f"Total merged records: {len(merged_df)}")

# Clean data
print("Cleaning data...")
# Drop rows missing player or minutes
merged_df = merged_df.dropna(subset=['player', 'minutes'])
merged_df = merged_df[merged_df['minutes'] > 0]

# Normalize position
def normalize_position(pos):
    if pd.isna(pos):
        return "Unknown"
    pos_str = str(pos).upper().strip()
    if pos_str.startswith('G'):
        return 'GK'
    elif pos_str.startswith('D'):
        return 'DF'
    elif pos_str.startswith('M'):
        return 'MF'
    elif pos_str.startswith('F') or pos_str.startswith('S') or pos_str.startswith('W'):
        return 'FW'
    else:
        return 'Unknown'

merged_df['position'] = merged_df['position'].apply(normalize_position)

print(f"Final cleaned records: {len(merged_df)}")

# Calculate age for each season (back-project from current age)
print("\n=== Computing age by season ===")
# Extract season start year
merged_df['season_start_year'] = merged_df['season'].str.slice(0, 4).astype(int)

# Get base season (latest season in data)
base_season_start_year = merged_df['season_start_year'].max()
print(f"Base season start year: {base_season_start_year}")

# Calculate years back from base season
merged_df['years_back'] = base_season_start_year - merged_df['season_start_year']

# Create age_season by back-projecting from current age
# age represents the age in the 2024-25 season (most recent)
merged_df['age_season'] = merged_df['age'] - merged_df['years_back']

# Validation: remove unrealistic ages (only for records where we have age data)
initial_age_count = merged_df['age_season'].notna().sum()
# Only validate ages that have been calculated (notna before validation)
has_age_before = merged_df['age_season'].notna()
merged_df.loc[has_age_before & ((merged_df['age_season'] < 15) | (merged_df['age_season'] > 45)), 'age_season'] = np.nan
final_age_count = merged_df['age_season'].notna().sum()

print(f"Age validation: {initial_age_count} records → {final_age_count} records")
print(f"Removed {initial_age_count - final_age_count} records with unrealistic ages")

# Use age_season as the primary age feature (keep NaN for records without age data)
merged_df['age'] = merged_df['age_season']

# Drop intermediate columns
merged_df = merged_df.drop(columns=['season_start_year', 'years_back', 'age_season'])

# Print stats by season
print("\n=== Records by Season ===")
print(merged_df['season'].value_counts())
print("\n=== Records by Position ===")
print(merged_df['position'].value_counts())
print("\n=== Records by League (top 10) ===")
print(merged_df['league'].value_counts().head(10))

# Save
output_file = os.path.join(processed_data_dir, "merged_clean.csv")
merged_df.to_csv(output_file, index=False)
print(f"\n✓ Saved to {output_file}")

print("\nColumn info:")
print(merged_df.info())
