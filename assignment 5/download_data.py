import kagglehub
import os
import shutil

data_dir = os.path.join(os.path.dirname(__file__), "data")

# Create data folder if it doesn't exist
os.makedirs(data_dir, exist_ok=True)

# Download first dataset - FIFA players data
print("Downloading FIFA players data...")
path1 = kagglehub.dataset_download("maso0dahmed/football-players-data")
print("Path to dataset 1:", path1)

# Download second dataset - 2024-25 season
print("\nDownloading 2024-25 season football players stats...")
path2 = kagglehub.dataset_download("hubertsidorowicz/football-players-stats-2024-2025")
print("Path to dataset 2:", path2)

# Copy both datasets to data folder
print("\nCopying datasets to data folder...")
for item in os.listdir(path1):
    src = os.path.join(path1, item)
    dst = os.path.join(data_dir, item)
    if os.path.isfile(src):
        shutil.copy2(src, dst)
    elif os.path.isdir(src):
        if os.path.exists(dst):
            shutil.rmtree(dst)
        shutil.copytree(src, dst)

for item in os.listdir(path2):
    src = os.path.join(path2, item)
    dst = os.path.join(data_dir, f"2024_25_{item}")
    if os.path.isfile(src):
        shutil.copy2(src, dst)
    elif os.path.isdir(src):
        if os.path.exists(dst):
            shutil.rmtree(dst)
        shutil.copytree(src, dst)

print("\nPath to dataset files:", data_dir)
print("All datasets copied to data folder successfully!")
print("\nFiles in data folder:")
for item in os.listdir(data_dir):
    print(f"  - {item}")
