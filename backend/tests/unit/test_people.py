import pytest

from backend.domain.people import display_name, initials


@pytest.mark.parametrize(
    ("email", "name", "letters"),
    [
        ("jane.smith@acme.com", "Jane Smith", "JS"),
        ("jsmith@acme.com", "Jsmith", "J"),
        ("jane.smith+crm@acme.com", "Jane Smith", "JS"),
        ("mary-ann_van.dyke@acme.com", "Mary Ann Van Dyke", "MD"),
        ("..jane..smith..@acme.com", "Jane Smith", "JS"),
        ("élodie.roy@acme.com", "Élodie Roy", "ÉR"),
        ("+@acme.com", "+@acme.com", "+"),
    ],
)
def test_names_and_initials(email: str, name: str, letters: str) -> None:
    assert display_name(email) == name
    assert initials(email) == letters
