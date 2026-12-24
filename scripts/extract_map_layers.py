import json
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "src/data/species.json"
MAP_SIZE = (1014, 1062)
LAYER_SIZE = (507, 531)
LAYERS_PER_ATLAS = 8
MAX_COLORS = 16
COLOR_DISTANCE = 42
BASE_DIFFERENCE = 45

ZOOM_INSETS = {
    "pseudalsophis-biserialis-biserialis": [(724, 382, 996, 638)],
    "chelonoidis-duncanensis": [(680, 323, 986, 556)],
    "conolophus-marthae": [(730, 360, 999, 637)],
    "conolophus-pallidus": [(730, 360, 999, 637)],
    "chelonoidis-donfaustoi": [(725, 382, 992, 638)],
    "camarhynchus-heliobates": [(684, 293, 994, 529)],
    "mimus-trifasciatus": [(669, 328, 1013, 608)],
    "naesiotus-nux": [(671, 381, 990, 583)],
    "lissachatina-fulica": [(667, 327, 1004, 541)],
}


def load_maps():
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    species = [entry for entry in data["species"] if entry.get("mapImage")]
    images = []
    for entry in species:
        path = ROOT / "src" / entry["mapImage"]
        image = Image.open(path).convert("RGB").resize(MAP_SIZE, Image.Resampling.BILINEAR)
        images.append(np.asarray(image, dtype=np.uint8))
    return species, images


def clean_base_map(base):
    return Image.fromarray(base)


def legend_bounds(image):
    rgb = np.asarray(image)
    white = (rgb.min(axis=2) > 210) & ((rgb.max(axis=2) - rgb.min(axis=2)) < 30)
    row_counts = white[650:1040, :420].sum(axis=1)
    active_rows = np.flatnonzero(row_counts > 35) + 650
    runs = []
    for row in active_rows:
        if not runs or row > runs[-1][-1] + 1:
            runs.append([int(row)])
        else:
            runs[-1].append(int(row))
    if not runs:
        raise ValueError("Could not locate the legend panel")
    rows = max(runs, key=len)
    y0, y1 = rows[0], rows[-1]
    ys, xs = np.where(white[y0:y1 + 1, :420])
    if not len(xs):
        raise ValueError("Legend panel contains no white swatches")
    return int(xs.min()), int(y0), int(xs.max()), int(y1)


def legend_palette(image):
    x0, y0, x1, y1 = legend_bounds(image)
    rgb = np.asarray(image)[y0:y1 + 1, x0:x1 + 1]
    hsv = np.asarray(image.convert("HSV"))[y0:y1 + 1, x0:x1 + 1]
    colored = (hsv[:, :, 1] > 90) & (hsv[:, :, 2] > 40)
    quantized = (rgb[colored] // 8) * 8
    counts = Counter(map(tuple, quantized.tolist()))
    palette = []
    for color, count in counts.most_common():
        candidate = np.asarray(color, dtype=np.int16)
        if count < 5:
            continue
        if all(np.linalg.norm(candidate - existing) > 35 for existing in palette):
            palette.append(candidate)
        if len(palette) == MAX_COLORS:
            break
    if not palette:
        raise ValueError("No colored classes found in the legend")
    return np.asarray(palette, dtype=np.uint8), (x0, y0, x1, y1)


def extract_layer(image, base, palette, species_id):
    rgb = image.astype(np.int16)
    closest_distance = np.full(MAP_SIZE[::-1], np.inf, dtype=np.float32)
    closest_class = np.zeros(MAP_SIZE[::-1], dtype=np.uint8)
    for class_index, color in enumerate(palette):
        distance = np.sum((rgb - color.astype(np.int16)) ** 2, axis=2)
        closer = distance < closest_distance
        closest_distance[closer] = distance[closer]
        closest_class[closer] = class_index

    base_diff = np.max(np.abs(rgb - base.astype(np.int16)), axis=2)
    valid = (closest_distance <= COLOR_DISTANCE ** 2) & (base_diff > BASE_DIFFERENCE)
    yy, xx = np.indices(valid.shape)
    valid &= ~((xx < 255) & (yy < 315))
    x0, y0, x1, y1 = legend_bounds(Image.fromarray(image.astype(np.uint8)))
    valid[y0:y1 + 1, x0:x1 + 1] = False
    for left, top, right, bottom in ZOOM_INSETS.get(species_id, []):
        valid[top:bottom, left:right] = False

    scores = closest_distance.copy()
    scores[~valid] = np.inf
    scores = scores.reshape(531, 2, 507, 2).transpose(0, 2, 1, 3).reshape(531, 507, 4)
    classes = closest_class.reshape(531, 2, 507, 2).transpose(0, 2, 1, 3).reshape(531, 507, 4)
    nearest = np.argmin(scores, axis=2)
    best_score = np.take_along_axis(scores, nearest[:, :, None], axis=2)[:, :, 0]
    best_class = np.take_along_axis(classes, nearest[:, :, None], axis=2)[:, :, 0]

    rgba = np.zeros((531, 507, 4), dtype=np.uint8)
    marked = np.isfinite(best_score)
    rgba[marked, :3] = palette[best_class[marked]]
    rgba[marked, 3] = 255
    return rgba


def main():
    species, images = load_maps()
    base = np.median(np.stack(images), axis=0).astype(np.uint8)
    clean_base_map(base).save(ROOT / "src/assets/maps/galapagos-map-base.jpg", quality=92, optimize=True)

    layers = []
    for entry, pixels in zip(species, images):
        image = Image.fromarray(pixels)
        palette, _ = legend_palette(image)
        rgba = extract_layer(pixels, base, palette, entry["id"])
        layers.append(rgba)

    for start in range(0, len(layers), LAYERS_PER_ATLAS):
        page = Image.new("RGBA", (LAYER_SIZE[0], LAYER_SIZE[1] * LAYERS_PER_ATLAS))
        for row, layer in enumerate(layers[start:start + LAYERS_PER_ATLAS]):
            page.paste(Image.fromarray(layer), (0, row * LAYER_SIZE[1]))
        page.save(ROOT / f"src/assets/maps/population-layers-{start // LAYERS_PER_ATLAS}.png", optimize=True)

    manifest = {
        "width": LAYER_SIZE[0],
        "height": LAYER_SIZE[1],
        "layersPerImage": LAYERS_PER_ATLAS,
        "species": [
            {
                "id": entry["id"],
                "colors": ["#%02x%02x%02x" % tuple(color) for color in legend_palette(Image.fromarray(pixels))[0]],
            }
            for entry, pixels in zip(species, images)
        ],
    }
    (ROOT / "src/data/map-layers.json").write_text(
        json.dumps(manifest, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    print(f"Extracted {len(layers)} map layers.")


if __name__ == "__main__":
    main()
