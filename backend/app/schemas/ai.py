from pydantic import BaseModel, Field


class AiInferRequest(BaseModel):
    frame_data_url: str = Field(min_length=100, max_length=3_000_000)
