from app.services.semester_key import study_semester

def test_study_semester_table():
    assert study_semester("Ganjil 2024/2025", 2024) == 1
    assert study_semester("Genap 2024/2025", 2024) == 2
    assert study_semester("Ganjil 2025/2026", 2024) == 3
    assert study_semester("Genap 2027/2028", 2024) == 8
    assert study_semester("Ganjil 2023/2024", 2024) is None
    assert study_semester(None, 2024) is None
    assert study_semester("Ganjil 2024/2025", None) is None
    assert study_semester("2024/2025", 2024) is None
