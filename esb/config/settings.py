import os
from typing import Dict, List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        configDict={
            "extra": "allow",  
        },
    )

    # Server
    host: str = "0.0.0.0"
    port: int = 8000
    workers: int = 4
    debug: bool = False
    allowed_origins: List[str] = ["*"]

    # Gateway JWT (internal ESB token)
    jwt_secret: str = os.getenv("JWT_SECRET", "CHANGE_ME_IN_PRODUCTION")
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    jwt_expiry_minutes: int = 60

    # Rate limiting
    rate_limit_rpm: int = 100  # Requests per minute per IP

    # Health checks
    health_check_interval: int = 15  # seconds

    # HTTP client
    http_timeout: float = 30.0  # seconds

    # TEP Store API
    # tep_client_id: str = "your_tep_client_id"
    tep_client_id: str = os.getenv("TEP_CLIENT_ID", "your_tep_client_id")
    tep_client_secret: str = os.getenv("TEP_CLIENT_SECRET", "your_tep_client_secret")

    # Choice Bank API (senderKey auth)
    choice_bank_sender_id: str = os.getenv("CHOICE_BANK_SENDER_ID", "your_choice_bank_sender_id")
    choice_bank_private_key: str = os.getenv("CHOICE_BANK_PRIVATE_KEY", "your_choice_bank_private_key")

    # M-Pesa Daraja
    mpesa_consumer_key: str = os.getenv("MPESA_CONSUMER_KEY", "your_mpesa_consumer_key")
    mpesa_consumer_secret: str = os.getenv("MPESA_CONSUMER_SECRET", "your_mpesa_consumer_secret")
    mpesa_shortcode: str = "174379"           # Sandbox shortcode
    mpesa_passkey: str = os.getenv("MPESA_PASSKEY", "your_mpesa_passkey")
    mpesa_callback_url: str = os.getenv("MPESA_CALLBACK_URL", "https://your-domain.com/api/v1/mpesa/callback")

    # Service Instance Registry
    @property
    def service_instances(self) -> Dict:
        """
        Define upstream service instances for the load balancer.
        Override via SERVICE_INSTANCES_JSON env var for dynamic config,
        or register with a service-discovery tool (Consul/etcd) in prod.
        """
        return {
            "tep_store": [
                {
                    "id": "tep-1",
                    "base_url": os.getenv("TEP_STORE_URL_1", "http://localhost:8000"),
                    "weight": 1,
                },
                {
                    "id": "tep-2",
                    "base_url": os.getenv("TEP_STORE_URL_2", "http://localhost:8001"),
                    "weight": 2,
                },
            ],
            "choice_bank": [
                {
                    "id": "cb-1",
                    "base_url": os.getenv(
                        "CHOICE_BANK_URL_1", "https://baas-pilot.choicebankapi.com"
                    ),
                    "weight": 1,
                },
            ],
            "mpesa": [
                {
                    "id": "mp-sandbox",
                    "base_url": os.getenv(
                        "MPESA_BASE_URL", "https://sandbox.safaricom.co.ke"
                    ),
                    "weight": 1,
                },
            ],
        }


settings = Settings()
