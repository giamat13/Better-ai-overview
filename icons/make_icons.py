"""Generates the extension's PNG icons (16/48/128) from scratch with Pillow.
Run: python3 make_icons.py
"""
from PIL import Image, ImageDraw

SIZES = (16, 48, 128)
BLUE = (66, 133, 244, 255)      # Google blue
TEAL = (32, 128, 141, 255)      # Perplexity-ish teal
WHITE = (255, 255, 255, 255)


def make_icon(size: int) -> Image.Image:
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    radius = int(s * 0.22)
    draw.rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=BLUE)

    # Right (teal) half, rounded only on its own outer edge, to depict a split view.
    mask = Image.new("L", (s, s), 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=255)
    right = Image.new("RGBA", (s, s), TEAL)
    right_mask = Image.new("L", (s, s), 0)
    rdraw = ImageDraw.Draw(right_mask)
    split_x = int(s * 0.52)
    rdraw.rectangle([split_x, 0, s, s], fill=255)
    combined_mask = Image.new("L", (s, s), 0)
    combined_mask.paste(right_mask, (0, 0), mask)
    img.paste(right, (0, 0), combined_mask)

    # Divider line between the two halves.
    line_w = max(1, int(s * 0.02))
    draw.rectangle([split_x - line_w // 2, 0, split_x + line_w // 2, s], fill=WHITE)

    # Small "spark" glyph on the right (teal) half to suggest an AI answer.
    cx, cy = int(s * 0.76), int(s * 0.5)
    r = int(s * 0.11)
    draw.polygon(
        [
            (cx, cy - r), (cx + r * 0.28, cy - r * 0.28),
            (cx + r, cy), (cx + r * 0.28, cy + r * 0.28),
            (cx, cy + r), (cx - r * 0.28, cy + r * 0.28),
            (cx - r, cy), (cx - r * 0.28, cy - r * 0.28),
        ],
        fill=WHITE,
    )

    return img.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    for size in SIZES:
        icon = make_icon(size)
        icon.save(f"icon{size}.png")
        print(f"wrote icon{size}.png")
