import pandas as pd
import numpy as np
import json
import os
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans

# Get the base directory
base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
processed_data_dir = os.path.join(base_dir, "data", "processed")

# Load merged data
print("Loading merged data...")
df = pd.read_csv(os.path.join(processed_data_dir, "merged_clean.csv"))

# Filter: minutes >= 900
print(f"Total records before filter: {len(df)}")
df = df[df['minutes'] >= 900].reset_index(drop=True)
print(f"Records with minutes >= 900: {len(df)}")

# Define features for PCA
# Use only features available in 2024-25 season data (the most recent)
pca_features = [
    'goals_per90', 'assists_per90', 'xg_per90', 'xa_per90',
    'prgp_per90', 'prgc_per90', 'sca_per90'
]

# Check which columns exist and have data
available_features = []
for feature in pca_features:
    if feature in df.columns and df[feature].notna().sum() > 0:
        available_features.append(feature)

print(f"\nAvailable PCA features: {available_features}")

# Filter to only records that have PCA feature data (primarily 2024-25)
# Keep only records where we have actual performance metrics
X = df[available_features].copy()

# Drop rows with too many NaNs (keep rows with at least 50% of features)
min_features_needed = len(available_features) * 0.5
X = X.dropna(thresh=min_features_needed)
print(f"Records with performance metrics for PCA: {len(X)}")

# Get corresponding indices and filter
valid_indices = X.index
df_filtered = df.loc[valid_indices].reset_index(drop=True)
X = X.reset_index(drop=True)

# Fill remaining NaNs with column median
print("Filling remaining NaNs with median...")
for col in available_features:
    X[col].fillna(X[col].median(), inplace=True)

# Standardize features
print("Standardizing features...")
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# Run PCA
print("Running PCA...")
pca = PCA(n_components=2)
X_pca = pca.fit_transform(X_scaled)

print(f"Explained variance ratios: {pca.explained_variance_ratio_}")
print(f"Total variance explained: {pca.explained_variance_ratio_.sum():.4f}")

# Run KMeans
print("Running KMeans clustering (k=6)...")
kmeans = KMeans(n_clusters=6, random_state=42, n_init=10)
clusters = kmeans.fit_predict(X_pca)

# Prepare JSON output - expand to all seasons
print("Preparing JSON output - expanding to all seasons...")

# First, create a mapping of player IDs to their PCA coordinates and clusters
player_pca_map = {}
for idx in range(len(df_filtered)):
    row = df_filtered.iloc[idx]
    player_name = str(row['player'])
    
    player_pca_map[player_name] = {
        'pc1': float(X_pca[idx, 0]),
        'pc2': float(X_pca[idx, 1]),
        'cluster': int(clusters[idx]),
        'goals_per90': round(float(row['goals_per90']), 3) if pd.notna(row['goals_per90']) else 0,
        'assists_per90': round(float(row['assists_per90']), 3) if pd.notna(row['assists_per90']) else 0,
        'xg_per90': round(float(row['xg_per90']), 3) if pd.notna(row['xg_per90']) else 0,
        'xa_per90': round(float(row['xa_per90']), 3) if pd.notna(row['xa_per90']) else 0,
        'prgp_per90': round(float(row['prgp_per90']), 3) if pd.notna(row['prgp_per90']) else 0,
        'prgc_per90': round(float(row['prgc_per90']), 3) if pd.notna(row['prgc_per90']) else 0,
        'sca_per90': round(float(row['sca_per90']), 3) if pd.notna(row['sca_per90']) else 0,
    }

# Now load all data (including all seasons) and match with PCA
print("Loading all season data...")
df_all = pd.read_csv(os.path.join(processed_data_dir, "merged_clean.csv"))
df_all = df_all[df_all['minutes'] >= 900].reset_index(drop=True)

pca_points = []
point_id = 0

# For each player-season combination, add to output
for idx in range(len(df_all)):
    row = df_all.iloc[idx]
    player_name = str(row['player'])
    
    # Only include if player has PCA coordinates
    if player_name not in player_pca_map:
        continue
    
    pca_coords = player_pca_map[player_name]
    
    point = {
        'id': point_id,
        'player': player_name,
        'season': str(row['season']),
        'league': str(row['league']),
        'squad': str(row['squad']),
        'position': str(row['position']),
        'age': int(round(row['age'])) if pd.notna(row['age']) else None,
        'minutes': int(row['minutes']),
        'pc1': pca_coords['pc1'],
        'pc2': pca_coords['pc2'],
        'cluster': pca_coords['cluster'],
        'goals_per90': pca_coords['goals_per90'],
        'assists_per90': pca_coords['assists_per90'],
        'xg_per90': pca_coords['xg_per90'],
        'xa_per90': pca_coords['xa_per90'],
        'prgp_per90': pca_coords['prgp_per90'],
        'prgc_per90': pca_coords['prgc_per90'],
        'sca_per90': pca_coords['sca_per90'],
    }
    pca_points.append(point)
    point_id += 1

print(f"Total points across all seasons: {len(pca_points)}")
print(f"Seasons represented: {sorted(set(p['season'] for p in pca_points))}")

# Save JSON
output_file = os.path.join(processed_data_dir, "pca_points.json")
with open(output_file, 'w') as f:
    json.dump(pca_points, f, indent=2)

print(f"\n✓ Saved {len(pca_points)} points (across all seasons) to {output_file}")
print(f"\nPoints by season:")
for season in sorted(set(p['season'] for p in pca_points)):
    count = sum(1 for p in pca_points if p['season'] == season)
    print(f"  {season}: {count} players")
