def test_health(client):
    response = client.get('/api/v1/health')
    assert response.status_code == 200
    assert response.json()['status'] == 'ok'


def test_ai_state_requires_authentication(client):
    response = client.get('/api/v1/health/ai-state')
    assert response.status_code == 401
