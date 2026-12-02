from abc import ABC, abstractmethod
from typing import ClassVar


class BaseAdapter(ABC):
    adapter_name: str = "base"
    supported_formats: ClassVar[list[str]] = []

    @abstractmethod
    def parse(self, raw_data: str | bytes | dict) -> list[dict]: ...

    @abstractmethod
    def normalize(self, record: dict) -> dict: ...

    def get_profile(self) -> dict:
        return {
            "adapter_name": self.adapter_name,
            "supported_formats": list(self.supported_formats),
        }
