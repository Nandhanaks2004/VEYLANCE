import pytest

def test_register_success(client):
    response = client.post("/api/auth/register", json={
        "username": "newuser",
        "email": "newuser@example.com",
        "password": "Password123!",
        "confirm_password": "Password123!"
    })
    assert response.status_code == 200
    data = response.json()
    assert "id" in data
    assert data["username"] == "newuser"
    assert data["email"] == "newuser@example.com"
    # Ensure no plaintext passwords are leaked
    assert "password" not in data
    assert "password_hash" not in data

def test_register_duplicate_username(client, test_user):
    response = client.post("/api/auth/register", json={
        "username": "testuser",
        "email": "another@example.com",
        "password": "Password123!",
        "confirm_password": "Password123!"
    })
    assert response.status_code == 400
    assert "registration failed" in response.json()["detail"].lower()

def test_register_duplicate_email(client, test_user):
    response = client.post("/api/auth/register", json={
        "username": "anotheruser",
        "email": "testuser@example.com",
        "password": "Password123!",
        "confirm_password": "Password123!"
    })
    assert response.status_code == 400
    assert "registration failed" in response.json()["detail"].lower()

def test_login_success(client, test_user):
    response = client.post("/api/auth/login", data={
        "username": "testuser",
        "password": "testpassword123"
    })
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"

def test_login_invalid_password(client, test_user):
    response = client.post("/api/auth/login", data={
        "username": "testuser",
        "password": "wrongpassword"
    })
    assert response.status_code == 401
    assert "Incorrect" in response.json()["detail"] or "invalid" in response.json()["detail"].lower()

def test_login_nonexistent_user(client):
    response = client.post("/api/auth/login", data={
        "username": "doesnotexist",
        "password": "somepassword"
    })
    assert response.status_code == 401
    assert "Incorrect" in response.json()["detail"] or "invalid" in response.json()["detail"].lower()

def test_protected_endpoint_without_token(client):
    response = client.get("/api/cases/")
    assert response.status_code == 401

def test_protected_endpoint_with_invalid_token(client):
    response = client.get("/api/cases/", headers={"Authorization": "Bearer invalidtoken"})
    assert response.status_code == 401

def test_protected_endpoint_with_valid_token(client, auth_headers):
    response = client.get("/api/cases/", headers=auth_headers)
    assert response.status_code == 200

def test_logout(client, auth_headers):
    # Veylance relies on client-side token deletion, but if there's a logout endpoint, it should return 200.
    response = client.post("/api/auth/logout", headers=auth_headers)
    # The API just returns {"msg": "Successfully logged out"}
    if response.status_code != 404:
        assert response.status_code == 200
