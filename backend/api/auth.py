from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import Optional
import re

from backend.core.database import get_db
from backend.models.auth import ApplicationUser
from backend.core.security import get_password_hash, verify_password, create_access_token, get_current_user

router = APIRouter()

class UserRegister(BaseModel):
    username: str
    password: str
    confirm_password: str
    email: Optional[EmailStr] = None

class Token(BaseModel):
    access_token: str
    token_type: str
    username: str

class UserResponse(BaseModel):
    id: str
    username: str
    email: Optional[str]
    is_active: bool

@router.post("/register", response_model=UserResponse)
def register_user(user_in: UserRegister, db: Session = Depends(get_db)):
    # Validate password match
    if user_in.password != user_in.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")
        
    # Weak password validation (example rules)
    if len(user_in.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters long")
        
    # User Enumeration protection: We should probably return a generic error or handle duplicate correctly.
    # Actually, returning "username already exists" is standard, but to be strict, we'll return generic.
    user = db.query(ApplicationUser).filter(ApplicationUser.username == user_in.username).first()
    if user:
        raise HTTPException(status_code=400, detail="Registration failed (Username or email unavailable)")
        
    if user_in.email:
        user_email = db.query(ApplicationUser).filter(ApplicationUser.email == user_in.email).first()
        if user_email:
            raise HTTPException(status_code=400, detail="Registration failed (Username or email unavailable)")
            
    # Hash password safely
    hashed_password = get_password_hash(user_in.password)
    
    # Normalize email: empty strings must be None to prevent unique constraint conflict in PostgreSQL
    clean_email = user_in.email.strip() if user_in.email and user_in.email.strip() else None

    db_user = ApplicationUser(
        username=user_in.username.strip(),
        email=clean_email,
        password_hash=hashed_password
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    return db_user


@router.post("/login", response_model=Token)
def login_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    # Simple Brute Force / Invalid login generic error
    generic_auth_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Incorrect username or password",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    user = db.query(ApplicationUser).filter(ApplicationUser.username == form_data.username).first()
    if not user:
        # Check email just in case they typed email
        user = db.query(ApplicationUser).filter(ApplicationUser.email == form_data.username).first()
        if not user:
            raise generic_auth_error
            
    if not verify_password(form_data.password, user.password_hash):
        raise generic_auth_error
        
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")

    # Generate token
    access_token = create_access_token(subject=user.id)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "username": user.username
    }


@router.get("/me", response_model=UserResponse)
def read_users_me(current_user: ApplicationUser = Depends(get_current_user)):
    return current_user
