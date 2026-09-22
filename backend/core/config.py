import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "SOC Platform API"
    API_V1_STR: str = "/api"
    
    # Configure SQLite database as default
    SQLALCHEMY_DATABASE_URI: str = os.getenv("DATABASE_URL", "sqlite:///./soc_platform.db")
    
    class Config:
        case_sensitive = True

settings = Settings()
