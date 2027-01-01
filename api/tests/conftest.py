import os

# Set before the app is imported, so tests never use real keys or a real database.
os.environ.update({"GROQ_API_KEY": "test", "GOOGLE_API_KEY": "test", "POSTGRES_URL": "postgresql://test"})
