from pathlib import Path

import pytest

from backend.core.config import SettingsError, load_settings

COMPLETE = {
    "DATABASE_URL": "postgresql://someone:hunter2@db.example/postgres",
    "SUPABASE_URL": "https://project.supabase.example/",
    "SUPABASE_PUBLISHABLE_KEY": "publishable",
}


@pytest.fixture
def env_file(tmp_path: Path) -> Path:
    path = tmp_path / ".env"
    path.write_text("".join(f"{name}={value}\n" for name, value in COMPLETE.items()))
    return path


def test_settings_come_from_the_file(env_file: Path) -> None:
    settings = load_settings({}, env_file)
    assert settings.database_url == COMPLETE["DATABASE_URL"]
    assert settings.supabase_url == "https://project.supabase.example"
    assert (settings.host, settings.port) == ("127.0.0.1", 8765)


def test_the_environment_wins_over_the_file(env_file: Path) -> None:
    settings = load_settings({"DATABASE_URL": "sqlite:///test.db"}, env_file)
    assert settings.database_url == "sqlite:///test.db"


@pytest.mark.parametrize("name", COMPLETE)
@pytest.mark.parametrize("blank", [True, False])
def test_a_missing_setting_is_named(name: str, blank: bool, tmp_path: Path) -> None:
    environ = {**COMPLETE, name: ""} if blank else {k: v for k, v in COMPLETE.items() if k != name}
    with pytest.raises(SettingsError, match=name) as refusal:
        load_settings(environ, tmp_path / "none")
    assert "hunter2" not in str(refusal.value)


def test_supabase_must_be_reached_securely(tmp_path: Path) -> None:
    for unsafe in (
        "http://project.supabase.example",
        "project.supabase.example",
        "http://127.0.0.1.evil.example",
    ):
        with pytest.raises(SettingsError, match="https"):
            load_settings({**COMPLETE, "SUPABASE_URL": unsafe}, tmp_path / "none")
    local = load_settings({**COMPLETE, "SUPABASE_URL": "http://127.0.0.1:8790"}, tmp_path / "none")
    assert local.supabase_url == "http://127.0.0.1:8790"


def test_printed_settings_leave_out_the_database_password(tmp_path: Path) -> None:
    assert "hunter2" not in repr(load_settings(COMPLETE, tmp_path / "none"))


def test_render_sets_the_name_and_port(tmp_path: Path) -> None:
    render = {**COMPLETE, "RENDER_EXTERNAL_HOSTNAME": "accountable.onrender.com", "PORT": "10001"}
    settings = load_settings(render, tmp_path / "none")
    assert (settings.public_host, settings.port) == ("accountable.onrender.com", 10001)
    elsewhere = load_settings({**COMPLETE, "PORT": "3000"}, tmp_path / "none")
    assert (elsewhere.public_host, elsewhere.port) == (None, 8765)


def test_an_unbuilt_frontend_says_what_to_run(tmp_path: Path) -> None:
    with pytest.raises(SettingsError, match="npm run build"):
        load_settings({**COMPLETE, "ACCOUNTABLE_FRONTEND": str(tmp_path)}, tmp_path / "none")
    (tmp_path / "index.html").touch()
    built = load_settings({**COMPLETE, "ACCOUNTABLE_FRONTEND": str(tmp_path)}, tmp_path / "none")
    assert built.frontend_dir == tmp_path


def test_the_assistant_is_optional(tmp_path: Path) -> None:
    settings = load_settings(COMPLETE, tmp_path / "none")
    assert settings.openrouter_key is None
    assert settings.openrouter_model == "openrouter/free"
    chosen = {"OPENROUTER_API_KEY": "sk-secret", "OPENROUTER_MODEL": "some/model"}
    settings = load_settings({**COMPLETE, **chosen}, tmp_path / "none")
    assert (settings.openrouter_key, settings.openrouter_model) == ("sk-secret", "some/model")
    assert "sk-secret" not in repr(settings)
    with pytest.raises(SettingsError, match="OPENROUTER_URL"):
        load_settings({**COMPLETE, "OPENROUTER_URL": "http://ai.example"}, tmp_path / "none")
