from flask import Flask, Response, jsonify
import pandas as pd
import sqlite3
import os

app = Flask(__name__)
app.config["DEBUG"] = True

# Get the directory where this server.py file is located
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_PATH = os.path.join(BASE_DIR, "data.db")

# Debug: Print the paths
print(f"Current working directory: {os.getcwd()}")
print(f"Server.py directory (BASE_DIR): {BASE_DIR}")
print(f"Database path: {DATABASE_PATH}")
print(f"Database exists: {os.path.exists(DATABASE_PATH)}")
print()

@app.route("/api/v1/get_data", methods=["GET"])
def get_data():
    # Connect to the SQLite database using absolute path
    connection = sqlite3.connect(DATABASE_PATH)
    
    # Read from the correct table exported by your notebook
    df = pd.read_sql('''
        SELECT * FROM wine_processed
    ''', con=connection)
    
    connection.close()

    # Return JSON and allow CORS
    return Response(
        response=df.to_json(orient="records"),
        headers={"Access-Control-Allow-Origin": "*"}
    )

# Start the server
app.run(port=8080)