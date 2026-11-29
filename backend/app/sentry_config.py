import os
import sentry_sdk

from dotenv import load_dotenv

load_dotenv()


def init_sentry():
    dsn = os.getenv("SENTRY_DSN", "").strip().strip('"').strip("'")
    if not dsn or not dsn.startswith(("http://", "https://")):
        return
    try:
        sentry_sdk.init(
            dsn=dsn,
            traces_sample_rate=0.1,
        )
    except Exception:
        pass
