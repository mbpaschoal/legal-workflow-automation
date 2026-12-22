from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

# Both workflow engines parse numbers in JavaScript before forwarding them.
SAFE_INTEGER = 2**53 - 1


class Fact(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    page: int = Field(ge=1, le=50)
    quote: str = Field(min_length=1, max_length=4000)


class Amount(Fact):
    kind: Literal["amount"]
    cents: int = Field(ge=0, le=SAFE_INTEGER)
