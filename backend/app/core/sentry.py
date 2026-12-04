
import os
import sentry_sdk
from dotenv import load_dotenv

load_dotenv()

def init_sentry():
    sentry_sdk.init(
        dsn=os.getenv("SENTRY_DSN"),
        environment=os.getenv("ENVIRONMENT", "development"),
        traces_sample_rate=0.2,

        data_collection={
            "user_info": False
        },
    )

    print("Sentry initialized successfully")
