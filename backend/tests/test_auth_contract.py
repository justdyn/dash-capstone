def test_login_error_does_not_reveal_which_credential_is_wrong(client, db_session):
    from tests.test_cpl_aggregate import _make_admin

    _make_admin(db_session, "auth-contract@example.com")

    wrong_password = client.post(
        "/api/v1/auth/login",
        data={"username": "auth-contract@example.com", "password": "wrong-password"},
    )
    unknown_email = client.post(
        "/api/v1/auth/login",
        data={"username": "unknown-contract@example.com", "password": "wrong-password"},
    )

    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json()["detail"] == unknown_email.json()["detail"]
    assert wrong_password.json()["detail"]
