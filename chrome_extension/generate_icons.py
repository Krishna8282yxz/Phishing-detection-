#!/usr/bin/env python3
"""
Generate Chrome extension icons for Phishing Detection Shield
Creates 16x16, 48x48, and 128x128 PNG icons
"""

import os
from pathlib import Path

def create_icons():
    """Generate placeholder icons"""
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        print("PIL not found. Install with: pip install Pillow")
        print("Creating placeholder icons instead...")
        create_placeholder_icons()
        return
    
    icon_dir = Path(__file__).parent / "images"
    icon_dir.mkdir(exist_ok=True)
    
    sizes = [16, 48, 128]
    
    for size in sizes:
        # Create a new image with gradient background
        img = Image.new('RGB', (size, size), color=(102, 126, 234))
        draw = ImageDraw.Draw(img)
        
        # Draw a shield shape (simplified)
        margin = size // 6
        
        # Shield outline
        draw.polygon([
            (size // 2, margin),
            (size - margin, margin + size // 4),
            (size - margin, size - margin),
            (size // 2, size - margin // 2),
            (margin, size - margin),
            (margin, margin + size // 4),
        ], outline=(255, 255, 255), width=max(1, size // 16))
        
        # Shield fill
        draw.polygon([
            (size // 2, margin),
            (size - margin, margin + size // 4),
            (size - margin, size - margin),
            (size // 2, size - margin // 2),
            (margin, size - margin),
            (margin, margin + size // 4),
        ], fill=(102, 126, 234))
        
        # Draw checkmark
        check_margin = size // 4
        draw.line([
            (check_margin + size // 6, size // 2),
            (size // 2 - size // 8, size - check_margin - size // 6),
            (size - check_margin - size // 6, check_margin + size // 6)
        ], fill=(255, 255, 255), width=max(1, size // 8))
        
        icon_path = icon_dir / f"icon-{size}.png"
        img.save(icon_path, 'PNG')
        print(f"✓ Created {icon_path}")

def create_placeholder_icons():
    """Create simple placeholder icons without PIL"""
    icon_dir = Path(__file__).parent / "images"
    icon_dir.mkdir(exist_ok=True)
    
    # Minimal valid PNG: 1x1 transparent pixel
    # This is the smallest valid PNG file that can be used as a placeholder
    png_data = bytes([
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,  # PNG signature
        0x00, 0x00, 0x00, 0x0D,  # IHDR length
        0x49, 0x48, 0x44, 0x52,  # IHDR
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,  # 1x1
        0x08, 0x06,  # 8-bit RGBA
        0x00, 0x00, 0x00,  # compression, filter, interlace
        0x90, 0x77, 0x53, 0xDE,  # CRC
        0x00, 0x00, 0x00, 0x0A,  # IDAT length
        0x49, 0x44, 0x41, 0x54,  # IDAT
        0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01,  # data
        0x0D, 0x0A, 0x2D, 0xB4,  # CRC
        0x00, 0x00, 0x00, 0x00,  # IEND length
        0x49, 0x45, 0x4E, 0x44,  # IEND
        0xAE, 0x42, 0x60, 0x82,  # CRC
    ])
    
    for size in [16, 48, 128]:
        icon_path = icon_dir / f"icon-{size}.png"
        with open(icon_path, 'wb') as f:
            f.write(png_data)
        print(f"✓ Created {icon_path} (placeholder)")

if __name__ == '__main__':
    print("Generating Phishing Detection Shield extension icons...")
    create_icons()
    print("\nDone! Icons are ready.")
