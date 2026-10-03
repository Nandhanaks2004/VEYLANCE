import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "SOC Platform API"
    API_V1_STR: str = "/api"
    
    # Configure SQLite database to ALWAYS use the project root path
    _project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    _db_path = os.path.join(_project_root, "soc_platform.db")
    SQLALCHEMY_DATABASE_URI: str = os.getenv("DATABASE_URL", f"sqlite:///{_db_path}")
    
    class Config:
        case_sensitive = True

settings = Settings()
