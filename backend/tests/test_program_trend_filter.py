from tests.test_cpl_metrics_api import _import_eight, _login, _make_user, _seed


def test_program_trend_filters_by_cohort(client, db_session):
    _make_user(db_session, "program-trend@example.com", "admin")
    headers = _login(client, "program-trend@example.com")
    _import_eight(client, headers)
    _seed(db_session, "dummy_grouped")

    all_cohorts = client.get("/api/v1/aggregates/program/trend", headers=headers)
    cohort_2024 = client.get(
        "/api/v1/aggregates/program/trend", headers=headers, params={"angkatan": 2024}
    )
    cohort_2023 = client.get(
        "/api/v1/aggregates/program/trend", headers=headers, params={"angkatan": 2023}
    )

    assert all_cohorts.status_code == cohort_2024.status_code == cohort_2023.status_code == 200
    assert len(all_cohorts.json()) >= 2
    assert cohort_2024.json()
    assert cohort_2024.json() == all_cohorts.json()
    assert cohort_2023.json() == []
