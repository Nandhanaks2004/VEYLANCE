import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "SOC Platform API"
    API_V1_STR: str = "/api"
    
    # Configure SQLite database to ALWAYS use the project root path
    _project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
    _db_path = os.path.join(_project_root, "soc_platform.db")
    
    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        db_url = os.getenv("DATABASE_URL")
        if db_url:
            if db_url.startswith("postgres://"):
                return db_url.replace("postgres://", "postgresql://", 1)
            return db_url
        return f"sqlite:///{self._db_path}"
    
    class Config:
        case_sensitive = True

settings = Settings()
