'''Extract a salient object as a transparent PNG with local U2NETP inference.'''
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

source, model, output = sys.argv[1:]
Image.MAX_IMAGE_PIXELS = 4_000_000
with Image.open(source, formats=['PNG', 'JPEG', 'WEBP']) as opened:
    image = ImageOps.exif_transpose(opened).convert('RGBA')
image.thumbnail((960, 960), Image.Resampling.LANCZOS)
pixels = np.asarray(image.convert('RGB').resize((320, 320), Image.Resampling.LANCZOS), dtype=np.float32)
pixels /= max(float(pixels.max()), 1.0)
pixels = (pixels - np.array([.485, .456, .406], dtype=np.float32)) / np.array([.229, .224, .225], dtype=np.float32)
tensor = np.ascontiguousarray(pixels.transpose(2, 0, 1)[None])
options = ort.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
session = ort.InferenceSession(model, options, providers=['CPUExecutionProvider'])
mask = session.run([session.get_outputs()[0].name], {session.get_inputs()[0].name: tensor})[0][0, 0]
minimum, maximum = float(mask.min()), float(mask.max())
if not np.isfinite([minimum, maximum]).all() or maximum - minimum < .01:
    raise ValueError('No clear subject detected')
mask = np.clip((mask - minimum) / (maximum - minimum), 0, 1)
alpha = Image.fromarray(np.uint8(mask * 255)).resize(image.size, Image.Resampling.LANCZOS)
original_alpha = np.asarray(image.getchannel('A'), dtype=np.uint16)
image.putalpha(Image.fromarray(np.uint8(original_alpha * np.asarray(alpha, dtype=np.uint16) // 255)))
image.save(output, 'PNG', optimize=True)
