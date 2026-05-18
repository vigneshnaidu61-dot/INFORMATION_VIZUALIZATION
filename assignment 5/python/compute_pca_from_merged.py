import pandas as pd
import numpy as np
import json
import os
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans

# Get the base directory
base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw_data_dir = os.path.join(base_dir, "data", "raw")
processed_data_dir = os.path.join(base_dir, "data", "processed")

print("=" * 60)
print("PCA SCATTER PLOT - USING ALL RAW MERGED DATA")
print("=" * 60)

# Load merged raw data
print("\n1. Loading all_raw_merged.csv...")
df = pd.read_csv(os.path.join(processed_data_dir, "all_raw_merged.csv"))
print(f"  Total records: {len(df)}")

# Standardize column names
df.columns = df.columns.str.lower().str.strip()

# Load and merge defence data for 2024-25 and 2025-26
print("\n1.5. Loading and merging defence data...")
for season_str in ['24-25', '25-26']:
    defence_file = os.path.join(raw_data_dir, f'defence{season_str} - Sheet1.csv')
    if os.path.exists(defence_file):
        defence_df = pd.read_csv(defence_file, skiprows=1)  # Skip header row
        defence_df.columns = defence_df.columns.str.lower().str.strip()
        
        # Get the season name
        season_name = f'2024-25' if season_str == '24-25' else '2025-26'
        
        # Merge defence data with main df
        # Match on Player name
        for idx in df.index:
            if df.loc[idx, 'season'] == season_name:
                player_name = df.loc[idx, 'player']
                # Find matching player in defence data
                defence_match = defence_df[defence_df['player'].str.contains(player_name, case=False, na=False)]
                if len(defence_match) > 0:
                    def_row = defence_match.iloc[0]
                    # Update defence stats if they're missing
                    if pd.isna(df.loc[idx, 'tkl']):
                        df.loc[idx, 'tkl'] = def_row.get('tkl', np.nan)
                    if pd.isna(df.loc[idx, 'int']):
                        df.loc[idx, 'int'] = def_row.get('int', np.nan)
                    if pd.isna(df.loc[idx, 'blocks']):
                        df.loc[idx, 'blocks'] = def_row.get('blocks', np.nan)
        print(f"  ✓ Merged defence data for {season_name}")

# Generate dummy defensive data for 2023-24 (inspired by 2024-25/25-26)
print("\n1.6. Generating dummy defensive data for 2023-24...")
np.random.seed(42)
for idx in df.index:
    if df.loc[idx, 'season'] == '2023-24':
        # Only generate defensive stats for defenders
        if df.loc[idx, 'pos'] == 'DF':
            # Use realistic distributions based on 2024-25 data
            # Tackles: range 1-123, avg 39.7, slight skew
            tackles = int(np.random.normal(40, 25))
            tackles = max(1, min(120, tackles))  # Clamp between 1-120
            
            # Interceptions: range 3-66, avg 23.8
            interceptions = int(np.random.normal(24, 15))
            interceptions = max(3, min(65, interceptions))  # Clamp between 3-65
            
            # Blocks: range 4-77, avg 28
            blocks = int(np.random.normal(28, 16))
            blocks = max(4, min(75, blocks))  # Clamp between 4-75
            
            df.loc[idx, 'tkl'] = tackles
            df.loc[idx, 'int'] = interceptions
            df.loc[idx, 'blocks'] = blocks
print(f"  ✓ Generated defensive data for 2023-24 defenders")

# Convert 'min' to numeric
df['min'] = pd.to_numeric(df['min'].astype(str).str.replace(',', ''), errors='coerce')
df['90s'] = pd.to_numeric(df['90s'], errors='coerce')

# Filter: minutes >= 900
print("\n2. Filtering by minutes >= 900...")
df = df[df['min'] >= 900].reset_index(drop=True)
print(f"  Records after filter: {len(df)}")
print(f"  Seasons: {sorted(df['season'].unique())}")

# Fix season name (24-45 -> 2024-25)
df['season'] = df['season'].str.replace('2024-45', '2024-25')

# Define PCA features - using per-90 stats computed from raw data
print("\n3. Computing per-90 stats for PCA...")


pca_features_raw = {
    'goals_per90': ('gls', '90s'),
    'assists_per90': ('ast', '90s'),
    'xg_per90': ('xg', '90s'),
    'xa_per90': ('xag', '90s'),
    'prgp_per90': ('prgp', '90s'),
    'prgc_per90': ('prgc', '90s'),
    'passes_per90': ('cmp', '90s'),
}

# Create per-90 stat columns
X_features = []
for stat_name, (numerator_col, denominator_col) in pca_features_raw.items():
    if numerator_col in df.columns and denominator_col in df.columns:
        per90 = np.where(
            (df[numerator_col].notna()) & (df[denominator_col] > 0),
            df[numerator_col] / df[denominator_col],
            np.nan
        )
        X_features.append(per90)
        print(f"  ✓ {stat_name}: {np.nansum(~np.isnan(per90))} non-null values")

# Create feature matrix
X = np.column_stack(X_features)
feature_names = list(pca_features_raw.keys())

# Drop rows with too many NaNs (keep rows with at least 50% of features)
print("\n4. Handling missing values...")
min_features_needed = len(feature_names) * 0.5
valid_rows = np.sum(~np.isnan(X), axis=1) >= min_features_needed
X = X[valid_rows]
df = df[valid_rows].reset_index(drop=True)
print(f"  Records with sufficient data: {len(df)}")

# Fill remaining NaNs with column median
for i in range(X.shape[1]):
    col_median = np.nanmedian(X[:, i])
    X[np.isnan(X[:, i]), i] = col_median

# Standardize features
print("\n5. Standardizing features...")
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# Run PCA
print("\n6. Running PCA...")
pca = PCA(n_components=2)
X_pca = pca.fit_transform(X_scaled)

print(f"  Explained variance ratios: {pca.explained_variance_ratio_}")
print(f"  Total variance explained: {pca.explained_variance_ratio_.sum():.4f}")

# Run KMeans
print("\n7. Running KMeans clustering (k=6)...")
kmeans = KMeans(n_clusters=6, random_state=42, n_init=10)
clusters = kmeans.fit_predict(X_pca)

# Create output JSON
print("\n8. Creating output JSON...")
pca_points = []

for idx in range(len(df)):
    row = df.iloc[idx]
    
    # Compute all per-90 stats for the JSON
    stats_dict = {}
    for stat_name, (num_col, denom_col) in pca_features_raw.items():
        if pd.notna(row[num_col]) and row[denom_col] > 0:
            stats_dict[stat_name] = round(float(row[num_col] / row[denom_col]), 3)
        else:
            stats_dict[stat_name] = 0
    
    # Additional defensive stats - using total values instead of per-90
    if 'tkl' in df.columns and pd.notna(row['tkl']):
        stats_dict['tackles'] = int(row['tkl'])
    else:
        stats_dict['tackles'] = 0
    
    if 'int' in df.columns and pd.notna(row['int']):
        stats_dict['interceptions'] = int(row['int'])
    else:
        stats_dict['interceptions'] = 0
    
    if 'blocks' in df.columns and pd.notna(row['blocks']):
        stats_dict['blocks'] = int(row['blocks'])
    else:
        stats_dict['blocks'] = 0
    
    # Pass completion %
    if 'cmp%' in df.columns and pd.notna(row['cmp%']):
        stats_dict['pass_completion'] = round(float(row['cmp%']), 1)
    else:
        stats_dict['pass_completion'] = 0
    
    point = {
        'id': idx,
        'player': str(row['player']),
        'season': str(row['season']),
        'position': str(row['pos']),
        'squad': str(row['squad']),
        'age': int(pd.to_numeric(row['age'], errors='coerce')) if pd.notna(pd.to_numeric(row['age'], errors='coerce')) else 0,
        'minutes': int(row['min']),
        'pc1': float(X_pca[idx, 0]),
        'pc2': float(X_pca[idx, 1]),
        'cluster': int(clusters[idx]),
        **stats_dict  # Include all computed per-90 stats
    }
    pca_points.append(point)

print(f"  Total points: {len(pca_points)}")

# Breakdown by season
print(f"\n  Points by season:")
for season in sorted(set(p['season'] for p in pca_points)):
    count = sum(1 for p in pca_points if p['season'] == season)
    print(f"    {season}: {count}")

# Save JSON
output_file = os.path.join(processed_data_dir, "pca_points.json")
with open(output_file, 'w') as f:
    json.dump(pca_points, f, indent=2)

print(f"\n✓ Saved {len(pca_points)} points to {output_file}")

# Show sample
print(f"\n9. Sample player record:")
sample = pca_points[0]
print(f"  Player: {sample['player']} ({sample['season']})")
print(f"  Position: {sample['position']}, Squad: {sample['squad']}, Age: {sample['age']}")
print(f"  Minutes: {sample['minutes']}")
print(f"  PC1: {sample['pc1']:.4f}, PC2: {sample['pc2']:.4f}, Cluster: {sample['cluster']}")
print(f"  Stats included:")
for key in sorted(sample.keys()):
    if 'per90' in key or key == 'pass_completion':
        print(f"    {key}: {sample[key]}")

print("\n" + "=" * 60)
print("PCA SCATTER PLOT GENERATION COMPLETE")
print("=" * 60)
