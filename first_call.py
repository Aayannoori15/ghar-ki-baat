"""First Sarvam call: turn one Hindi sentence into speech (hello.wav)."""
import os
from pathlib import Path

from sarvamai import SarvamAI
from sarvamai.play import save

HERE = Path(__file__).parent


def load_env():
    """Read KEY=value lines from .env without overriding real env vars."""
    env = HERE / ".env"
    if env.exists():
        for line in env.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                name, value = line.split("=", 1)
                if value.strip():
                    os.environ.setdefault(name.strip(), value.strip().strip("\"'"))


def main():
    load_env()
    key = os.environ.get("SARVAM_API_KEY")
    if not key:
        raise SystemExit("Add your key to .env after SARVAM_API_KEY= and run again.")

    client = SarvamAI(api_subscription_key=key)
    response = client.text_to_speech.convert(
        text="नमस्ते दादी! आप कैसी हैं? मुझे आपकी बहुत याद आती है।",
        language_code="hi-IN",
        model="bulbul:v4-flash",
        speaker="simran_hi_conversation",
    )
    out = HERE / "hello.wav"
    save(response, str(out))
    print(f"It works! Saved {out.name} ({out.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
