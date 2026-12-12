import base64

import cv2
import numpy as np
from numpy.typing import NDArray


def decode_frame(data_url: str, *, invalid_url: str, invalid_frame: str) -> NDArray[np.uint8]:
    _, separator, encoded = data_url.partition(',')
    if not separator:
        raise ValueError(invalid_url)

    image = np.frombuffer(base64.b64decode(encoded), dtype=np.uint8)
    frame = cv2.imdecode(image, cv2.IMREAD_COLOR)
    if frame is None:
        raise ValueError(invalid_frame)
    return frame
