def test_customers_requires_auth(client):
    resp = client.get("/api/customers")
    assert resp.status_code in (401, 403)


def test_invalid_token_rejected(client):
    resp = client.get("/api/customers", headers={"Authorization": "Bearer not-a-real-token"})
    assert resp.status_code == 401


def test_customers_with_valid_auth(client, auth_headers):
    resp = client.get("/api/customers", headers=auth_headers)
    assert resp.status_code == 200
