"""Optional local alerts. Alert failures must never stop the watchlist."""

from pathlib import Path

try:
    import winsound
except ImportError:  # pragma: no cover - winsound is Windows-only.
    winsound = None


SOUND_PATH = Path(__file__).resolve().parent.parent / "assets" / "notification.wav"


def play_sound() -> None:
    """Play the bundled alert sound when the platform supports it."""
    if winsound is None:
        return
    try:
        # Play the bundled custom sound without freezing the Streamlit page.
        winsound.PlaySound(
            str(SOUND_PATH),
            winsound.SND_FILENAME | winsound.SND_ASYNC | winsound.SND_NODEFAULT,
        )
    except Exception:
        try:
            # Keep a built-in fallback if the WAV is missing or unsupported.
            winsound.MessageBeep(winsound.MB_ICONASTERISK)
        except Exception:
            pass


def notify(title: str, message: str, sound: bool = True) -> None:
    try:
        from plyer import notification
        notification.notify(title=title, message=message, app_name="PoE2 Trade Sniper", timeout=8)
    except Exception:
        pass
    if sound:
        play_sound()
