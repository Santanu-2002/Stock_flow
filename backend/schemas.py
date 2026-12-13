from decimal import Decimal
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=140)]
Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]

class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")

class Login(Input):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)

class UserInput(Input):
    name: Name
    email: EmailStr
    role: Literal["admin", "manager", "sales executive"]
    active: bool = True
    password: str | None = Field(default=None, min_length=12, max_length=256)

class CustomerInput(Input):
    name: Name
    email: EmailStr
    phone: str = Field(pattern=r"^[+0-9() .-]{5,32}$")
    company: str = Field(default="", max_length=140)
    address: str = Field(default="", max_length=2000)
    active: bool = True

class ProductInput(Input):
    name: Name
    sku: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
    category: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    description: str = Field(default="", max_length=4000)
    price: Money
    active: bool = True

class Adjustment(Input):
    kind: Literal["in", "out", "set"]
    quantity: int = Field(ge=0, le=1000000000)
    reason: Reason
    minimum: int | None = Field(default=None, ge=0, le=1000000000)

class OrderLine(Input):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=1000000)

class OrderInput(Input):
    customer_id: int = Field(gt=0)
    items: list[OrderLine] = Field(min_length=1, max_length=100)

class Decision(Input):
    action: Literal["approve", "reject"]
    remarks: Reason

class Threshold(Input):
    amount: Money
