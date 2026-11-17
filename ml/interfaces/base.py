"""Base interfaces for ML models and fallback handlers."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class BaseMLModule(ABC):
    """Abstract base class for all CivicAI ML modules."""

    @property
    @abstractmethod
    def name(self) -> str:
        """Model identifier name."""
        pass

    @property
    @abstractmethod
    def version(self) -> str:
        """Model semantic version."""
        pass

    @abstractmethod
    def is_ready(self) -> bool:
        """Check if heavy transformer/model weights are loaded and ready."""
        pass

    @abstractmethod
    def predict(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        """Execute prediction, falling back gracefully if weights are not loaded."""
        pass
